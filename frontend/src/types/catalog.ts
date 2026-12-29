export type Tier = 'Z1' | 'Z2' | 'Z3';
export type HealthStatus = 'HEALTHY' | 'DRIFT' | 'AT_RISK' | 'BREACH';
export type Certification = 'CERTIFIED' | 'GOLD' | 'BETA' | 'INTERNAL';
export type AccessStatus = 'AVAILABLE' | 'GRANTED' | 'REQUEST_ACCESS';
export type RunTick = 'ok' | 'warn' | 'drift' | 'fail';

export interface ColumnMeta {
  name: string;
  type: string;
  expr?: string | null;
  transform?: string | null;
  pii?: 'EXPOSED' | 'HASHED' | null;
  isPk?: boolean;
  fk?: boolean;
  drifted?: boolean;
  description?: string | null;
}

export interface SchemaDiffItem {
  kind: 'ADDED' | 'REMOVED' | 'RENAMED' | 'TYPE_CHANGED';
  col?: string;
  from?: string;
  to?: string;
  fromType?: string;
  toType?: string;
}

export interface SampleQuery {
  title: string;
  sql: string;
}

export interface DataProductNode {
  id: string;
  fullName: string;
  displayName: string;
  listingName?: string;
  certification: Certification;
  accessStatus: AccessStatus;
  refreshCadence: string;
  consumerCount: number;
  rating: number;
  tier: Tier;
  engine: string;
  owner: string;
  stewardEmail: string;
  universe: string;
  grain: string;
  sla: string;
  slaTarget: number;
  fresh: number;
  cost: number;
  rows: string;
  num: number;
  match: number;
  status: HealthStatus;
  desc: string;
  businessUseCases: string[];
  glossaryTerms: string[];
  sampleQueries: SampleQuery[];
  spark: number[];
  runs: RunTick[];
  sql: string;
  columns: ColumnMeta[];
  upstreams: string[];
  schemaDiff: SchemaDiffItem[];
}

export interface TableEdge {
  from: string;
  to: string;
  kind: 'ER' | 'FLOW';
  cardinality?: string;
}

export interface ColumnEdge {
  fromTable: string;
  fromCol: string;
  toTable: string;
  toCol: string;
  transform: string;
}

export interface OpenLineageRecord {
  eventType: string;
  eventTime?: string;
  job?: { namespace?: string; name?: string };
  inputs?: Array<{ name?: string; namespace?: string }>;
  outputs?: Array<{ name?: string; namespace?: string }>;
  _source?: string;
}

export interface AccessRequestRecord {
  requestId: string;
  productId: string;
  fullName: string;
  requester: string;
  roleName: string;
  justification: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  grantSql: string;
  createdAt: string;
}

export interface CatalogResponse {
  mode: 'snowflake' | 'demo';
  warehouse?: string;
  database?: string;
  account?: string;
  generatedAt: string;
  nodes: DataProductNode[];
  edges: TableEdge[];
  columnEdges: ColumnEdge[];
  openLineageEvents: OpenLineageRecord[];
  accessRequests: AccessRequestRecord[];
}
