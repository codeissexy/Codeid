from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .catalog_seed import build_demo_catalog
from .models import (
    CatalogResponse,
    ColumnEdge,
    ColumnMeta,
    DataProductNode,
    OpenLineageRecord,
    TableEdge,
)

logger = logging.getLogger("dataflix.snowflake")

SPCS_TOKEN_PATH = Path("/snowflake/session/token")


def _format_rows(n: int | float | None) -> str:
    val = float(n or 0)
    if val >= 1e9:
        return f"{val / 1e9:.2f}B"
    if val >= 1e6:
        return f"{val / 1e6:.2f}M"
    if val >= 1e3:
        return f"{val / 1e3:.1f}K"
    return f"{int(val)}"


def _short_name(fqn: str) -> str:
    return fqn.split(".")[-1].strip('"').lower()


def _infer_tier(fqn: str) -> str:
    upper = fqn.upper()
    if any(k in upper for k in ("RAW", "BRONZE", "SRC", "LANDING", "STREAM")):
        return "Z1"
    if any(k in upper for k in ("GOLD", "MART", "MKT", "EXEC", "BI_", "ML_")):
        return "Z3"
    return "Z2"


def _infer_universe(schema: str) -> str:
    s = schema.upper()
    if any(k in s for k in ("IDENT", "USER", "MEMBER")):
        return "Member Identity"
    if any(k in s for k in ("BILL", "REV", "SUB", "FIN")):
        return "Revenue & Retention"
    if any(k in s for k in ("STREAM", "PLAY", "EVENT", "TELEM")):
        return "Playback Telemetry"
    if any(k in s for k in ("CAT", "TITLE", "CONTENT")):
        return "Catalog & Taste"
    if any(k in s for k in ("EXEC", "BI", "KPI", "REPORT")):
        return "Executive Intelligence"
    if "ML" in s:
        return "ML & Personalization"
    return schema.replace("_", " ").title() or "Core Analytics"


class SnowflakeCatalogClient:
    """Connects to Snowflake inside Snowpark Container Services (SPCS) using the
    mounted OAuth session token at `/snowflake/session/token`, or falls back to
    standard env-var credentials / demo mode for local development.
    """

    def __init__(self) -> None:
        self.demo_mode_env = os.getenv("DEMO_MODE", "auto").lower()
        self.database = os.getenv("SNOWFLAKE_DATABASE", "DATAFLIX_MKT")
        self.warehouse = os.getenv("SNOWFLAKE_WAREHOUSE", "DATAFLIX_WH")
        self.account = os.getenv("SNOWFLAKE_ACCOUNT", "")
        self.host = os.getenv("SNOWFLAKE_HOST", "")
        self.role = os.getenv("SNOWFLAKE_ROLE", "")

    def is_live_configured(self) -> bool:
        if self.demo_mode_env == "true":
            return False
        if SPCS_TOKEN_PATH.exists() and self.host:
            return True
        if self.account and os.getenv("SNOWFLAKE_USER") and os.getenv("SNOWFLAKE_PASSWORD"):
            return True
        return False

    def _connect(self):
        import snowflake.connector

        if SPCS_TOKEN_PATH.exists() and self.host:
            token = SPCS_TOKEN_PATH.read_text(encoding="utf-8").strip()
            kwargs: dict[str, Any] = {
                "host": self.host,
                "account": self.account or self.host.split(".")[0],
                "authenticator": "oauth",
                "token": token,
                "warehouse": self.warehouse,
                "database": self.database,
            }
            if self.role:
                kwargs["role"] = self.role
            return snowflake.connector.connect(**kwargs)

        return snowflake.connector.connect(
            account=self.account,
            user=os.getenv("SNOWFLAKE_USER"),
            password=os.getenv("SNOWFLAKE_PASSWORD"),
            warehouse=self.warehouse,
            database=self.database,
            role=self.role or None,
        )

    def fetch_catalog(self) -> CatalogResponse:
        if not self.is_live_configured():
            return build_demo_catalog()

        try:
            with self._connect() as conn:
                with conn.cursor() as cur:
                    return self._query_snowflake_metadata(cur)
        except Exception as exc:
            logger.exception("Snowflake metadata query failed; falling back to demo catalog: %s", exc)
            fallback = build_demo_catalog()
            fallback.warehouse = f"{self.warehouse} (fallback)"
            return fallback

    def _query_snowflake_metadata(self, cur) -> CatalogResponse:
        db = self.database.replace('"', "")
        cur.execute(
            f"""
            SELECT TABLE_CATALOG, TABLE_SCHEMA, TABLE_NAME, TABLE_TYPE,
                   ROW_COUNT, BYTES, LAST_ALTERED, COMMENT
            FROM "{db}".INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA NOT IN ('INFORMATION_SCHEMA')
            ORDER BY TABLE_SCHEMA, TABLE_NAME
            LIMIT 120
            """
        )
        raw_tables = cur.fetchall()

        cur.execute(
            f"""
            SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE, COMMENT
            FROM "{db}".INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA NOT IN ('INFORMATION_SCHEMA')
            ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION
            """
        )
        col_map: dict[str, list[ColumnMeta]] = {}
        for schema, tbl, col, dtype, comment in cur.fetchall():
            key = f"{db}.{schema}.{tbl}".upper()
            pii = "EXPOSED" if any(k in col.lower() for k in ("email", "phone", "ssn", "ip_addr", "address")) else None
            if "hash" in col.lower() and pii == "EXPOSED":
                pii = "HASHED"
            col_map.setdefault(key, []).append(
                ColumnMeta(name=col.lower(), type=dtype, pii=pii, description=comment or None)
            )

        nodes: list[DataProductNode] = []
        valid_ids: set[str] = set()
        now_utc = datetime.now(timezone.utc)

        for cat, schema, tbl, ttype, row_count, byte_count, last_altered, comment in raw_tables:
            fqn = f"{cat}.{schema}.{tbl}"
            nid = _short_name(fqn)
            valid_ids.add(nid)
            fresh_min = 5
            if last_altered is not None:
                la = last_altered if last_altered.tzinfo else last_altered.replace(tzinfo=timezone.utc)
                fresh_min = max(1, int((now_utc - la).total_seconds() // 60))
            cols = col_map.get(fqn.upper(), [])
            rc = float(row_count or 0)
            est_cost = round(max(4.0, (float(byte_count or 0) / (1024**3)) * 1.8 + 6.0), 2)
            tier = _infer_tier(fqn)
            engine = "BI" if "DASH" in tbl.upper() else ("ML" if tbl.upper().startswith("ML_") else ("SQL" if "VIEW" in str(ttype).upper() else "SNOWFLAKE"))

            nodes.append(
                DataProductNode(
                    id=nid,
                    fullName=fqn,
                    displayName=tbl.replace("_", " ").title(),
                    listingName=f"{schema.title()} — {tbl.replace('_', ' ').title()}",
                    certification="GOLD" if tier == "Z3" else ("CERTIFIED" if tier == "Z2" else "INTERNAL"),
                    accessStatus="AVAILABLE",
                    refreshCadence="Live Snowflake",
                    consumerCount=12,
                    rating=4.8,
                    tier=tier,  # type: ignore[arg-type]
                    engine=engine,
                    owner=schema.lower(),
                    universe=_infer_universe(schema),
                    grain="Snowflake Table",
                    sla="60m",
                    slaTarget=60,
                    fresh=fresh_min,
                    cost=est_cost,
                    rows=_format_rows(rc),
                    num=rc,
                    match=99 if fresh_min <= 60 else 92,
                    status="HEALTHY" if fresh_min <= 180 else "AT_RISK",
                    desc=comment or f"Live Snowflake Internal Marketplace asset {fqn}.",
                    businessUseCases=["Self-Serve Analytics", "Cross-Functional Reporting"],
                    glossaryTerms=[schema.title(), tier],
                    sampleQueries=[
                        {
                            "title": f"Preview {tbl}",
                            "sql": f"SELECT *\nFROM {fqn}\nLIMIT 50;",
                        }
                    ],
                    spark=[max(1.0, rc * f) for f in (0.91, 0.93, 0.94, 0.96, 0.97, 0.99, 1.0)],
                    runs=["ok", "ok", "ok", "ok", "ok", "ok", "ok" if fresh_min <= 180 else "warn"],
                    sql=f"-- Live Snowflake object metadata\nSELECT * FROM {fqn} LIMIT 100;",
                    columns=cols,
                    upstreams=[],
                )
            )

        edges: list[TableEdge] = []
        col_edges: list[ColumnEdge] = []
        events: list[OpenLineageRecord] = []

        # Attempt real object dependency lineage from ACCOUNT_USAGE (requires IMPORTED PRIVILEGES on SNOWFLAKE)
        try:
            cur.execute(
                f"""
                SELECT REFERENCED_DATABASE || '.' || REFERENCED_SCHEMA || '.' || REFERENCED_OBJECT_NAME AS src,
                       REFERENCING_DATABASE || '.' || REFERENCING_SCHEMA || '.' || REFERENCING_OBJECT_NAME AS dst
                FROM SNOWFLAKE.ACCOUNT_USAGE.OBJECT_DEPENDENCIES
                WHERE REFERENCING_DATABASE = '{db}' OR REFERENCED_DATABASE = '{db}'
                LIMIT 250
                """
            )
            seen_e: set[str] = set()
            for src, dst in cur.fetchall():
                a, b = _short_name(src), _short_name(dst)
                if a in valid_ids and b in valid_ids and a != b and f"{a}->{b}" not in seen_e:
                    seen_e.add(f"{a}->{b}")
                    edges.append(TableEdge(**{"from": a, "to": b, "kind": "FLOW"}))
        except Exception as exc:
            logger.info("OBJECT_DEPENDENCIES unavailable for current role: %s", exc)

        # Attempt real column-level lineage from ACCOUNT_USAGE.ACCESS_HISTORY (past 7 days)
        try:
            cur.execute(
                f"""
                SELECT
                  src.value:objectName::STRING AS src_obj,
                  src_col.value:columnName::STRING AS src_col,
                  dst.value:objectName::STRING AS dst_obj,
                  dst.value:columnName::STRING AS dst_col
                FROM SNOWFLAKE.ACCOUNT_USAGE.ACCESS_HISTORY ah,
                     LATERAL FLATTEN(input => ah.OBJECTS_MODIFIED) om,
                     LATERAL FLATTEN(input => om.value:columns) dst,
                     LATERAL FLATTEN(input => dst.value:directSources) src_col,
                     LATERAL FLATTEN(input => ah.DIRECT_OBJECTS_ACCESSED) src
                WHERE ah.QUERY_START_TIME >= DATEADD('day', -7, CURRENT_TIMESTAMP())
                  AND dst.value:columnName IS NOT NULL
                  AND src_col.value:columnName IS NOT NULL
                  AND om.value:objectName::STRING LIKE '{db}.%'
                LIMIT 300
                """
            )
            seen_c: set[str] = set()
            for src_obj, src_col, dst_obj, dst_col in cur.fetchall():
                a, b = _short_name(src_obj), _short_name(dst_obj)
                k = f"{a}.{src_col.lower()}->{b}.{dst_col.lower()}"
                if a in valid_ids and b in valid_ids and k not in seen_c:
                    seen_c.add(k)
                    col_edges.append(
                        ColumnEdge(
                            fromTable=a,
                            fromCol=src_col.lower(),
                            toTable=b,
                            toCol=dst_col.lower(),
                            transform="DIRECT",
                        )
                    )
        except Exception as exc:
            logger.info("ACCESS_HISTORY column lineage unavailable: %s", exc)

        return CatalogResponse(
            mode="snowflake",
            warehouse=self.warehouse,
            database=db,
            account=self.account or self.host,
            generatedAt=now_utc.isoformat(),
            nodes=nodes,
            edges=edges,
            columnEdges=col_edges,
            openLineageEvents=events,
            accessRequests=[],
        )

    def log_access_request(self, grant_sql: str, req_id: str) -> None:
        """Optional audit persistence in Snowflake if configured; safely no-ops in demo mode."""
        if not self.is_live_configured():
            return
        try:
            with self._connect() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "CREATE TABLE IF NOT EXISTS DATAFLIX_ACCESS_REQUESTS (REQUEST_ID VARCHAR, GRANT_SQL VARCHAR, CREATED_AT TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP())"
                    )
                    cur.execute(
                        "INSERT INTO DATAFLIX_ACCESS_REQUESTS (REQUEST_ID, GRANT_SQL) VALUES (%s, %s)",
                        (req_id, grant_sql),
                    )
        except Exception as exc:
            logger.warning("Could not persist access request in Snowflake: %s", exc)
