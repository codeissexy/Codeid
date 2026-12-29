import { ColumnEdge, ColumnMeta, DataProductNode, RunTick, TableEdge } from '../types/catalog';

export const ENGINE_THEME: Record<string, { a: string; b: string; accent: string }> = {
  PG: { a: '#172554', b: '#0a0c14', accent: '#60a5fa' },
  SNOWFLAKE: { a: '#0c4a6e', b: '#081018', accent: '#38bdf8' },
  KAFKA: { a: '#4c0519', b: '#0f070c', accent: '#fb7185' },
  DBT: { a: '#431407', b: '#0f0906', accent: '#fb923c' },
  SQL: { a: '#083344', b: '#070c12', accent: '#38bdf8' },
  ML: { a: '#064e3b', b: '#060f0d', accent: '#34d399' },
  BI: { a: '#3b0764', b: '#0d0713', accent: '#c084fc' },
};

export const JOIN_KEY_CANDIDATES = ['user_id', 'title_id', 'session_hour', 'genre', 'event_id'];

export function getTransitive(id: string, edges: TableEdge[], dir: 'up' | 'down'): string[] {
  const seen = new Set<string>();
  const q = [id];
  while (q.length) {
    const cur = q.shift()!;
    for (const e of edges) {
      const nxt = dir === 'down' ? (e.from === cur ? e.to : null) : e.to === cur ? e.from : null;
      if (nxt && !seen.has(nxt) && nxt !== id) {
        seen.add(nxt);
        q.push(nxt);
      }
    }
  }
  return Array.from(seen);
}

export interface MetadataProfile {
  upDirect: string[];
  dnDirect: string[];
  downAll: string[];
  upAll: string[];
  totalImpactCost: number;
  blastScore: number;
  tags: Array<{ label: string; cls: string }>;
  cast: ColumnMeta[];
  joinKeys: string[];
  story: string;
  runs: RunTick[];
}

export function getMetadataProfile(
  node: DataProductNode,
  nodes: DataProductNode[],
  edges: TableEdge[]
): MetadataProfile {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const upDirect = edges.filter((e) => e.to === node.id).map((e) => e.from);
  const dnDirect = edges.filter((e) => e.from === node.id).map((e) => e.to);
  const downAll = getTransitive(node.id, edges, 'down');
  const upAll = getTransitive(node.id, edges, 'up');
  const downCost = downAll.reduce((s, id) => s + (nodeMap.get(id)?.cost || 0), 0);
  const totalImpactCost = (node.cost || 0) + downCost;
  const blastScore = downAll.length * 120 + totalImpactCost + node.consumerCount * 0.4;

  const tags: Array<{ label: string; cls: string }> = [];
  if (node.certification === 'GOLD') tags.push({ label: 'Gold Certified', cls: 'gold' });
  else if (node.certification === 'CERTIFIED') tags.push({ label: 'Certified', cls: 'ok' });
  if (node.status === 'BREACH') tags.push({ label: 'SLA Breach', cls: 'brand' });
  if (node.status === 'DRIFT') tags.push({ label: 'Schema Drift', cls: 'gold' });
  if (node.columns.some((c) => c.pii === 'EXPOSED')) tags.push({ label: 'PII Vault', cls: 'brand' });
  if (node.columns.some((c) => c.pii === 'HASHED')) tags.push({ label: 'SHA-256 Masked', cls: 'gold' });
  if (node.engine === 'KAFKA') tags.push({ label: 'Streaming', cls: 'sky' });
  if (node.engine === 'ML') tags.push({ label: 'ML Feature Store', cls: 'ok' });

  const scored = [...node.columns].sort((a, b) => {
    const sc = (c: ColumnMeta) =>
      (c.pii === 'EXPOSED' ? 6 : 0) +
      (c.pii === 'HASHED' ? 5 : 0) +
      (c.isPk ? 4 : 0) +
      (/mrr|sec|hours|score|email|affinity|tenure/.test(c.name) ? 3 : 0) +
      (c.transform === 'AGG' ? 2 : 0);
    return sc(b) - sc(a);
  });

  const joinKeys = JOIN_KEY_CANDIDATES.filter((jk) => node.columns.some((c) => c.name === jk));
  const originTxt = upDirect.length ? `Built from ${upDirect.join(' + ')}` : `Primary ${node.engine} source table`;
  const piiCount = node.columns.filter((c) => c.pii === 'EXPOSED').length;
  const hashCount = node.columns.filter((c) => c.pii === 'HASHED').length;
  const veil = piiCount ? ` · ${piiCount} exposed PII field` : hashCount ? ` · SHA-256 masked` : '';
  const impact = downAll.length
    ? `, serving ${downAll.length} downstream products (${node.consumerCount} active consumers, $${totalImpactCost.toFixed(0)}/d footprint)`
    : `, directly consumed by ${node.consumerCount} business users`;

  const runs: RunTick[] = node.runs?.length === 7 ? [...node.runs] : ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'];
  if (node.status === 'BREACH') runs[6] = 'fail';
  else if (node.status === 'DRIFT') runs[6] = 'drift';

  return {
    upDirect,
    dnDirect,
    downAll,
    upAll,
    totalImpactCost,
    blastScore,
    tags,
    cast: scored.slice(0, 4),
    joinKeys,
    story: `${originTxt} at ${node.grain} grain (${node.rows} rows)${veil}${impact}.`,
    runs,
  };
}

export function getRelationshipBridge(
  anchorId: string,
  targetId: string,
  nodes: DataProductNode[],
  edges: TableEdge[]
): string {
  if (edges.some((e) => e.from === anchorId && e.to === targetId)) return 'Downstream Consumer';
  if (edges.some((e) => e.from === targetId && e.to === anchorId)) return 'Upstream Input';
  const a = nodes.find((n) => n.id === anchorId);
  const b = nodes.find((n) => n.id === targetId);
  if (!a || !b) return 'Related';
  const shared = JOIN_KEY_CANDIDATES.find(
    (k) => a.columns.some((c) => c.name === k) && b.columns.some((c) => c.name === k)
  );
  if (shared) return `Shares ${shared}`;
  if (a.universe === b.universe) return a.universe;
  return 'Same Steward';
}

export function traceColumn(tableId: string, colName: string, columnEdges: ColumnEdge[]) {
  const nodes = new Set<string>([tableId]);
  const cols = new Set<string>([`${tableId}.${colName}`]);
  const edgeKeys = new Set<string>();
  const uq = [{ t: tableId, c: colName }];
  while (uq.length) {
    const x = uq.shift()!;
    for (const e of columnEdges) {
      if (e.toTable === x.t && e.toCol === x.c) {
        edgeKeys.add(`${e.fromTable}.${e.fromCol}->${e.toTable}.${e.toCol}`);
        nodes.add(e.fromTable);
        const k = `${e.fromTable}.${e.fromCol}`;
        if (!cols.has(k)) {
          cols.add(k);
          uq.push({ t: e.fromTable, c: e.fromCol });
        }
      }
    }
  }
  const dq = [{ t: tableId, c: colName }];
  while (dq.length) {
    const x = dq.shift()!;
    for (const e of columnEdges) {
      if (e.fromTable === x.t && e.fromCol === x.c) {
        edgeKeys.add(`${e.fromTable}.${e.fromCol}->${e.toTable}.${e.toCol}`);
        nodes.add(e.toTable);
        const k = `${e.toTable}.${e.toCol}`;
        if (!cols.has(k)) {
          cols.add(k);
          dq.push({ t: e.toTable, c: e.toCol });
        }
      }
    }
  }
  return { nodes, cols, edgeKeys };
}

export function traceTable(tableId: string, edges: TableEdge[]) {
  const nodes = new Set<string>([tableId]);
  const edgeKeys = new Set<string>();
  const u = [tableId];
  while (u.length) {
    const c = u.shift()!;
    for (const e of edges) {
      if (e.to === c) {
        edgeKeys.add(`${e.from}->${e.to}`);
        if (!nodes.has(e.from)) {
          nodes.add(e.from);
          u.push(e.from);
        }
      }
    }
  }
  const d = [tableId];
  while (d.length) {
    const c = d.shift()!;
    for (const e of edges) {
      if (e.from === c) {
        edgeKeys.add(`${e.from}->${e.to}`);
        if (!nodes.has(e.to)) {
          nodes.add(e.to);
          d.push(e.to);
        }
      }
    }
  }
  return { nodes, edgeKeys };
}
