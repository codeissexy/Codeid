from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class ColumnMeta(BaseModel):
    name: str
    type: str = "VARCHAR"
    expr: Optional[str] = None
    transform: Optional[str] = None
    pii: Optional[Literal["EXPOSED", "HASHED"]] = None
    isPk: bool = False
    fk: bool = False
    drifted: bool = False
    description: Optional[str] = None


class SchemaDiffItem(BaseModel):
    kind: Literal["ADDED", "REMOVED", "RENAMED", "TYPE_CHANGED"]
    col: Optional[str] = None
    from_col: Optional[str] = Field(default=None, alias="from")
    to_col: Optional[str] = Field(default=None, alias="to")
    fromType: Optional[str] = None
    toType: Optional[str] = None

    model_config = {"populate_by_name": True}


class DataProductNode(BaseModel):
    id: str
    fullName: str
    displayName: str
    listingName: Optional[str] = None
    certification: Literal["CERTIFIED", "GOLD", "BETA", "INTERNAL"] = "INTERNAL"
    accessStatus: Literal["AVAILABLE", "GRANTED", "REQUEST_ACCESS"] = "AVAILABLE"
    refreshCadence: str = "Hourly"
    consumerCount: int = 24
    rating: float = 4.8
    tier: Literal["Z1", "Z2", "Z3"] = "Z2"
    engine: str = "SNOWFLAKE"
    owner: str = "core-platform"
    stewardEmail: str = "data-stewards@company.internal"
    universe: str = "Core Analytics"
    grain: str = "Tabular"
    sla: str = "30m"
    slaTarget: int = 30
    fresh: int = 5
    cost: float = 25.0
    rows: str = "1.0M"
    num: float = 1_000_000.0
    match: int = 98
    status: Literal["HEALTHY", "DRIFT", "AT_RISK", "BREACH"] = "HEALTHY"
    desc: str = ""
    businessUseCases: list[str] = Field(default_factory=list)
    glossaryTerms: list[str] = Field(default_factory=list)
    sampleQueries: list[dict[str, str]] = Field(default_factory=list)
    spark: list[float] = Field(default_factory=list)
    runs: list[Literal["ok", "warn", "drift", "fail"]] = Field(default_factory=list)
    sql: str = ""
    columns: list[ColumnMeta] = Field(default_factory=list)
    upstreams: list[str] = Field(default_factory=list)
    schemaDiff: list[SchemaDiffItem] = Field(default_factory=list)


class TableEdge(BaseModel):
    from_table: str = Field(alias="from")
    to_table: str = Field(alias="to")
    kind: Literal["ER", "FLOW"] = "FLOW"
    cardinality: str = ""

    model_config = {"populate_by_name": True}


class ColumnEdge(BaseModel):
    fromTable: str
    fromCol: str
    toTable: str
    toCol: str
    transform: str = "DIRECT"


class OpenLineageRecord(BaseModel):
    eventType: str = "COMPLETE"
    eventTime: str = ""
    job: dict = Field(default_factory=dict)
    inputs: list[dict] = Field(default_factory=list)
    outputs: list[dict] = Field(default_factory=list)
    source: str = Field(default="snowflake", alias="_source")

    model_config = {"populate_by_name": True}


class AccessRequestCreate(BaseModel):
    productId: str
    requester: str
    roleName: str = "DATA_ANALYST_ROLE"
    justification: str


class AccessRequestRecord(BaseModel):
    requestId: str
    productId: str
    fullName: str
    requester: str
    roleName: str
    justification: str
    status: Literal["PENDING", "APPROVED", "DENIED"] = "PENDING"
    grantSql: str
    createdAt: str


class CatalogResponse(BaseModel):
    mode: Literal["snowflake", "demo"]
    warehouse: Optional[str] = None
    database: Optional[str] = None
    account: Optional[str] = None
    generatedAt: str
    nodes: list[DataProductNode]
    edges: list[TableEdge]
    columnEdges: list[ColumnEdge]
    openLineageEvents: list[OpenLineageRecord]
    accessRequests: list[AccessRequestRecord]
