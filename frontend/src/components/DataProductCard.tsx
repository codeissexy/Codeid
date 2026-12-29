import React from 'react';
import { DataProductNode, RunTick, TableEdge } from '../types/catalog';
import { getMetadataProfile } from '../lib/metadata';
import { ConstellationArt } from './ConstellationArt';

const RUN_COLOR: Record<RunTick, string> = {
  ok: '#34d399',
  warn: '#fbbf24',
  drift: '#f59e0b',
  fail: '#e50914',
};

interface Props {
  node: DataProductNode;
  nodes: DataProductNode[];
  edges: TableEdge[];
  inList: boolean;
  grid?: boolean;
  bridge?: string;
  onOpen: (id: string) => void;
  onTrace: (id: string) => void;
  onToggleList: (id: string) => void;
}

export const DataProductCard: React.FC<Props> = ({
  node,
  nodes,
  edges,
  inList,
  grid = false,
  bridge,
  onOpen,
  onTrace,
  onToggleList,
}) => {
  const p = getMetadataProfile(node, nodes, edges);
  const pct = Math.min(100, Math.round((node.fresh / Math.max(1, node.slaTarget)) * 100));
  const barCol = node.status === 'BREACH' ? '#e50914' : node.status === 'DRIFT' ? '#fbbf24' : pct > 90 ? '#fb7185' : '#34d399';

  const statusBadge =
    node.status === 'BREACH'
      ? { label: 'SLA BREACH', bg: '#e50914', color: '#fff' }
      : node.status === 'DRIFT'
      ? { label: 'DRIFT', bg: '#fbbf24', color: '#0a0a0d' }
      : node.certification === 'GOLD'
      ? { label: 'GOLD', bg: 'rgba(251,191,36,0.22)', color: '#fde68a' }
      : node.certification === 'CERTIFIED'
      ? { label: 'CERTIFIED', bg: 'rgba(52,211,153,0.2)', color: '#6ee7b7' }
      : null;

  return (
    <article
      className={`title-card${grid ? ' grid' : ''}`}
      onClick={() => onOpen(node.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(node.id)}
    >
      <div className="title-card-art">
        <ConstellationArt node={node} edges={edges} />
      </div>
      <div className="title-card-scrim" />
      {bridge && <span className="bridge-pill">{bridge}</span>}

      <div className="title-card-body">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span
            style={{
              fontFamily: 'ui-monospace, Menlo, monospace',
              fontSize: 9.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.78)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.universe}
          </span>
          {statusBadge && !bridge && (
            <span
              style={{
                padding: '2px 6px',
                borderRadius: 4,
                fontFamily: 'ui-monospace, Menlo, monospace',
                fontSize: 9,
                fontWeight: 700,
                background: statusBadge.bg,
                color: statusBadge.color,
              }}
            >
              {statusBadge.label}
            </span>
          )}
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {node.displayName}
            </span>
            <span className="cadence" title="7-day run chronicle">
              {p.runs.map((r, i) => (
                <i key={i} style={{ background: RUN_COLOR[r], height: r === 'fail' ? 12 : r === 'drift' ? 11 : 8 }} />
              ))}
            </span>
          </div>

          <div
            style={{
              marginTop: 3,
              fontFamily: 'ui-monospace, Menlo, monospace',
              fontSize: 10,
              color: 'rgba(255,255,255,0.7)',
              display: 'flex',
              gap: 6,
              alignItems: 'center',
            }}
          >
            <span>{node.engine}</span>
            <span>·</span>
            <span>{node.rows}</span>
            <span>·</span>
            <span>{node.consumerCount} users</span>
            <span>·</span>
            <span>↓{p.downAll.length}</span>
          </div>

          <div style={{ display: 'flex', gap: 4, marginTop: 6, overflow: 'hidden' }}>
            {p.cast.slice(0, 3).map((c) => (
              <span key={c.name} className={`card-cast-chip ${c.pii === 'EXPOSED' ? 'pii' : c.pii === 'HASHED' ? 'hash' : ''}`}>
                {c.name}
              </span>
            ))}
          </div>

          <div className="card-hover-bar">
            <span style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 9.5, color: 'rgba(255,255,255,0.68)' }}>
              {node.accessStatus === 'GRANTED' ? '● Ready in Snowsight' : node.accessStatus === 'REQUEST_ACCESS' ? 'Request Access' : 'Available'}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                className="mini-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onTrace(node.id);
                }}
              >
                Trace
              </button>
              <button
                className="mini-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleList(node.id);
                }}
              >
                {inList ? '✓' : '+'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="title-card-progress">
        <i style={{ width: `${pct}%`, background: barCol }} />
      </div>
    </article>
  );
};
