from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .models import AccessRequestCreate, AccessRequestRecord, CatalogResponse
from .snowflake_client import SnowflakeCatalogClient

app = FastAPI(
    title="Dataflix — Snowflake Internal Marketplace API",
    version="1.0.0",
    description="SPCS-ready backend serving Snowflake Internal Marketplace metadata, table & column lineage, and access requests.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ALLOW_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sf_client = SnowflakeCatalogClient()
_access_requests: list[AccessRequestRecord] = []
_cached_catalog: CatalogResponse | None = None


def _get_catalog(refresh: bool = False) -> CatalogResponse:
    global _cached_catalog
    if _cached_catalog is None or refresh:
        _cached_catalog = sf_client.fetch_catalog()
    _cached_catalog.accessRequests = list(_access_requests)
    return _cached_catalog


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "mode": "snowflake" if sf_client.is_live_configured() else "demo",
        "database": sf_client.database,
        "warehouse": sf_client.warehouse,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/catalog", response_model=CatalogResponse)
def get_catalog(refresh: bool = False) -> CatalogResponse:
    return _get_catalog(refresh=refresh)


@app.get("/api/products/{product_id}")
def get_product(product_id: str) -> dict[str, Any]:
    cat = _get_catalog()
    node = next((n for n in cat.nodes if n.id == product_id), None)
    if not node:
        raise HTTPException(status_code=404, detail=f"Data product '{product_id}' not found")
    ups = [e.from_table for e in cat.edges if e.to_table == product_id]
    dns = [e.to_table for e in cat.edges if e.from_table == product_id]
    return {
        "product": node.model_dump(by_alias=True),
        "upstreams": ups,
        "downstreams": dns,
        "columnEdges": [
            c.model_dump() for c in cat.columnEdges if c.fromTable == product_id or c.toTable == product_id
        ],
    }


@app.get("/api/access-requests", response_model=list[AccessRequestRecord])
def list_access_requests() -> list[AccessRequestRecord]:
    return list(_access_requests)


@app.post("/api/access-requests", response_model=AccessRequestRecord)
def create_access_request(payload: AccessRequestCreate) -> AccessRequestRecord:
    cat = _get_catalog()
    node = next((n for n in cat.nodes if n.id == payload.productId), None)
    if not node:
        raise HTTPException(status_code=404, detail=f"Data product '{payload.productId}' not found")

    db_name = node.fullName.split(".")[0]
    role = "".join(ch for ch in payload.roleName.upper() if ch.isalnum() or ch == "_") or "DATA_ANALYST_ROLE"
    grant_sql = (
        f"-- Approve in Snowsight (SECURITYADMIN / DATA STEWARD)\n"
        f"GRANT USAGE ON DATABASE {db_name} TO ROLE {role};\n"
        f"GRANT SELECT ON TABLE {node.fullName} TO ROLE {role};"
    )
    rec = AccessRequestRecord(
        requestId=f"REQ-{uuid.uuid4().hex[:6].upper()}",
        productId=node.id,
        fullName=node.fullName,
        requester=payload.requester.strip() or "business.user@company.internal",
        roleName=role,
        justification=payload.justification.strip(),
        status="PENDING",
        grantSql=grant_sql,
        createdAt=datetime.now(timezone.utc).isoformat(),
    )
    _access_requests.insert(0, rec)
    sf_client.log_access_request(grant_sql, rec.requestId)
    return rec


# Static SPA hosting for single-container SPCS deployment
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
if STATIC_DIR.exists():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = (STATIC_DIR / full_path).resolve()
        if full_path and candidate.is_file() and STATIC_DIR in candidate.parents:
            return FileResponse(str(candidate))
        index_file = STATIC_DIR / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found")
