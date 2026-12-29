import React, { useState } from 'react';
import { Check, Columns3, Copy, KeyRound, Play, Plus, X } from 'lucide-react';
import { ColumnEdge, DataProductNode, OpenLineageRecord, RunTick, TableEdge } from '../types/catalog';
import { getMetadataProfile, getRelationshipBridge } from '../lib/metadata';
import { ConstellationArt } from './ConstellationArt';
import { DataProductCard } from './DataProductCard';

const RUN_COLOR: Record<RunTick, string> = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  drift: '#f59e0b',
  fail: 'var(--brand)',
};

interface Props {
  node: DataProductNode;
  nodes: DataProductNode[];
  edges: TableEdge[];
  columnEdges: ColumnEdge[];
  events: OpenLineageRecord[];
  myList: Set<string>;
  onClose: () => void;
  onOpenDetail: (id: string) => void;
  onExplore: (id: string) => void;
  onColumnLineage: (id: string, col?: string) => void;
  onRequestAccess: (id: string) => void;
  onToggleList: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const StorySheet: React.FC<Props> = ({
  node,
  nodes,
  edges,
  columnEdges,
  events,
  myList,
  onClose,
  onOpenDetail,
  onExplore,
  onColumnLineage,
  onRequestAccess,
  onToggleList,
  onNotify,
}) => {
  const [tab, setTab] = useState<'cols' | 'map' | 'sql' | 'ol'>('cols');
  const p = getMetadataProfile(node, nodes, edges);
  const inList = myList.has(node.id);
  const stCol = node.status === 'BREACH' ? 'var(--brand)' : node.status === 'DRIFT' ? 'var(--warn)' : 'var(--ok)';
  const related = Array.from(
    new Set([...p.dnDirect, ...p.upDirect, ...nodes.filter((x) => x.id !== node.id && x.universe === node.universe).map((x) => x.id)])
  )
    .slice(0, 3)
    .map((id) => nodes.find((n) => n.id === id))
    .filter(Boolean) as DataProductNode[];

  const copySql = async (sql: string) => {
    try {
      await navigator.clipboard.writeText(sql);
      onNotify('Copied Snowflake SQL for Snowsight');
    } catch {
      onNotify('Select SQL manually to copy');
    }
  };

  const renderUniverseSvg = () => {
    const ups = p.upDirect.map((id) => nodes.find((n) => n.id === id)).filter(Boolean) as DataProductNode[];
    const dns = p.dnDirect.map((id) => nodes.find((n) => n.id === id)).filter(Boolean) as DataProductNode[];
    const rows = Math.max(ups.length, dns.length, 1);
    const H = Math.max(200, rows * 64 + 40);
    const W = 800;
    const cy = H / 2;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', borderRadius: 12, background: 'var(--code-bg)', border: '1px solid var(--border)' }}>
        {ups.map((u, i) => {
          const y = (H / (ups.length + 1)) * (i + 1) - 24;
          const w = Math.max(1.5, Math.min(4.2, Math.log10(Math.max(1000, u.num || 1e5)) - 3));
          return (
            <g key={u.id}>
              <path d={`M 222 ${y + 24} C 264 ${y + 24}, 264 ${cy}, 301 ${cy}`} fill="none" stroke="var(--sky)" strokeOpacity={0.65} strokeWidth={w} />
              <g style={{ cursor: 'pointer' }} onClick={() => onOpenDetail(u.id)}>
                <rect x={24} y={y} width={198} height={48} rx={10} fill="var(--surface)" stroke="var(--border-strong)" />
                <text x={36} y={y + 18} fontFamily="ui-monospace,Menlo,monospace" fontSize={9} fontWeight={700} fill="var(--ink-dim)">{u.engine} · {u.universe}</text>
                <text x={36} y={y + 35} fontFamily="ui-monospace,Menlo,monospace" fontSize={11.5} fontWeight={700} fill="var(--ink)">{u.id}</text>
              </g>
            </g>
          );
        })}
        {dns.map((d, i) => {
          const y = (H / (dns.length + 1)) * (i + 1) - 24;
          return (
            <g key={d.id}>
              <path d={`M 499 ${cy} C 538 ${cy}, 538 ${y + 24}, 578 ${y + 24}`} fill="none" stroke={node.status === 'BREACH' ? 'var(--brand)' : 'var(--ok)'} strokeOpacity={0.72} strokeWidth={2.2} />
              <g style={{ cursor: 'pointer' }} onClick={() => onOpenDetail(d.id)}>
                <rect x={578} y={y} width={198} height={48} rx={10} fill="var(--surface)" stroke="var(--border-strong)" />
                <text x={590} y={y + 18} fontFamily="ui-monospace,Menlo,monospace" fontSize={9} fontWeight={700} fill="var(--ink-dim)">{d.engine} · {d.universe}</text>
                <text x={590} y={y + 35} fontFamily="ui-monospace,Menlo,monospace" fontSize={11.5} fontWeight={700} fill="var(--ink)">{d.id}</text>
              </g>
            </g>
          );
        })}
        <g>
          <rect x={301} y={cy - 24} width={198} height={48} rx={10} fill="var(--brand-soft)" stroke="var(--brand)" strokeWidth={2} />
          <text x={313} y={cy - 6} fontFamily="ui-monospace,Menlo,monospace" fontSize={9} fontWeight={700} fill="var(--brand)">{node.engine} · {node.universe}</text>
          <text x={313} y={cy + 11} fontFamily="ui-monospace,Menlo,monospace" fontSize={11.5} fontWeight={700} fill="var(--ink)">{node.id}</text>
        </g>
      </svg>
    );
  };

  const relEvents = events.filter((ev) =>
    [...(ev.inputs || []), ...(ev.outputs || [])].some((d) => (d.name || '').toLowerCase().includes(node.id))
  );

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-sheet">
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            right: 16,
            top: 16,
            zIndex: 20,
            width: 36,
            height: 36,
            borderRadius: 99,
            border: 0,
            background: 'rgba(10,10,14,0.82)',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={18} />
        </button>

        <div style={{ position: 'relative', height: 256, overflow: 'hidden' }}>
          <ConstellationArt node={node} edges={edges} isHero />
          <div className="hero-scrim-l" />
          <div className="hero-scrim-b" />
          <div style={{ position: 'absolute', inset: 0, zIndex: 10, padding: '24px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{ width: 18, height: 18, borderRadius: 4, background: 'var(--brand)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 900 }}>D</span>
              <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--ink-muted)' }}>
                {node.listingName || node.universe} · {node.certification}
              </span>
              <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10, fontWeight: 700, color: stCol, padding: '2px 6px', borderRadius: 4, background: 'rgba(0,0,0,0.5)' }}>
                {node.status}
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: 'clamp(24px, 3.4vw, 38px)', fontWeight: 900, letterSpacing: '-0.02em' }}>{node.displayName}</h2>
            <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11.5, color: 'var(--ink-dim)', marginTop: 4 }}>{node.fullName}</div>
            <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="df-btn cta" style={{ padding: '8px 16px', fontSize: 12.5 }} onClick={() => { onClose(); onExplore(node.id); }}>
                <Play size={13} fill="currentColor" /> Explore Lineage
              </button>
              <button className="df-btn cta2" style={{ padding: '8px 16px', fontSize: 12.5 }} onClick={() => { onClose(); onColumnLineage(node.id); }}>
                <Columns3 size={13} /> Column Lineage
              </button>
              {node.accessStatus === 'REQUEST_ACCESS' && (
                <button className="df-btn brand" style={{ padding: '8px 15px', fontSize: 12.5 }} onClick={() => onRequestAccess(node.id)}>
                  <KeyRound size={13} /> Request Access
                </button>
              )}
              <button className="df-btn cta2" style={{ padding: '8px 14px', fontSize: 12.5 }} onClick={() => onToggleList(node.id)}>
                {inList ? <Check size={13} /> : <Plus size={13} />} {inList ? 'In List' : 'My List'}
              </button>
            </div>
          </div>
        </div>

        <div style={{ padding: '24px 32px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Story & Marketplace Credits */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-dim)' }}>The Story of This Data</div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{p.story}</p>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--ink-muted)' }}>{node.desc}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {p.tags.map((t) => (
                  <span key={t.label} className={`meta-tag ${t.cls}`}>{t.label}</span>
                ))}
                {node.glossaryTerms.map((g) => (
                  <span key={g} className="meta-tag">{g}</span>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, color: 'var(--ink-muted)' }}>
              <div><span style={{ color: 'var(--ink-dim)' }}>Origin:</span>{' '}
                {p.upDirect.length ? p.upDirect.map((id, i) => (
                  <React.Fragment key={id}>
                    {i > 0 && ', '}
                    <button onClick={() => onOpenDetail(id)} style={{ background: 'transparent', border: 0, padding: 0, textDecoration: 'underline', color: 'var(--ink)', cursor: 'pointer', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11.5 }}>{id}</button>
                  </React.Fragment>
                )) : <strong style={{ color: 'var(--ink)' }}>Primary Source</strong>}
              </div>
              <div><span style={{ color: 'var(--ink-dim)' }}>Cast:</span> <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', color: 'var(--ink)', fontSize: 11 }}>{p.cast.map((c) => c.name).join(', ')}</span></div>
              <div><span style={{ color: 'var(--ink-dim)' }}>Sequels:</span>{' '}
                {p.dnDirect.length ? p.dnDirect.map((id, i) => (
                  <React.Fragment key={id}>
                    {i > 0 && ', '}
                    <button onClick={() => onOpenDetail(id)} style={{ background: 'transparent', border: 0, padding: 0, textDecoration: 'underline', color: 'var(--ink)', cursor: 'pointer', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11.5 }}>{id}</button>
                  </React.Fragment>
                )) : <strong style={{ color: 'var(--ink)' }}>Final Mart</strong>}
              </div>
              <div><span style={{ color: 'var(--ink-dim)' }}>Steward:</span> <strong style={{ color: 'var(--ink)' }}>{node.stewardEmail}</strong></div>
              <div><span style={{ color: 'var(--ink-dim)' }}>Access:</span> <strong style={{ color: node.accessStatus === 'GRANTED' ? 'var(--ok)' : node.accessStatus === 'REQUEST_ACCESS' ? 'var(--warn)' : 'var(--sky)' }}>{node.accessStatus.replace('_', ' ')}</strong></div>
              <div><span style={{ color: 'var(--ink-dim)' }}>Impact Cost:</span> <strong style={{ color: 'var(--ink)' }}>${p.totalImpactCost.toFixed(0)}/d</strong> (${node.cost.toFixed(0)} self)</div>
            </div>
          </div>

          {/* 7-Day Run Chronicle */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-dim)', marginBottom: 8 }}>7-Day Run Chronicle</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {p.runs.map((r, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: 99, background: RUN_COLOR[r] }} />
                  <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 9.5, color: 'var(--ink-dim)' }}>T-{6 - i}d</span>
                </div>
              ))}
            </div>
          </div>

          {/* Starter Query for Business Users */}
          {node.sampleQueries?.length > 0 && (
            <div style={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: 12, fontWeight: 700 }}>Try in Snowsight — {node.sampleQueries[0].title}</span>
                <button className="df-btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => copySql(node.sampleQueries[0].sql)}>
                  <Copy size={12} /> Copy SQL
                </button>
              </div>
              <pre className="sql-pre" style={{ border: 0, borderRadius: 0 }}>{node.sampleQueries[0].sql}</pre>
            </div>
          )}

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 20, borderBottom: '1px solid var(--border)' }}>
            {([
              ['cols', `Columns (${node.columns.length})`],
              ['map', 'Universe Map'],
              ['sql', 'SQL & Diff'],
              ['ol', 'OpenLineage'],
            ] as const).map(([k, lbl]) => (
              <button key={k} className={`nav-link${tab === k ? ' active' : ''}`} style={{ paddingBottom: 10 }} onClick={() => setTab(k)}>
                {lbl}
              </button>
            ))}
          </div>

          {tab === 'cols' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {node.columns.map((c, idx) => {
                const ups = columnEdges.filter((e) => e.toTable === node.id && e.toCol === c.name);
                const dns = columnEdges.filter((e) => e.fromTable === node.id && e.fromCol === c.name);
                return (
                  <div key={c.name} style={{ display: 'flex', gap: 14, padding: '12px 14px', borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, fontWeight: 900, color: 'var(--ink-dim)', width: 24 }}>{String(idx + 1).padStart(2, '0')}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, fontWeight: 700 }}>{c.name}</span>
                          {c.isPk && <span className="meta-tag sky" style={{ padding: '0 6px', fontSize: 9.5 }}>PK</span>}
                          {c.pii === 'EXPOSED' && <span className="meta-tag brand" style={{ padding: '0 6px', fontSize: 9.5 }}>EXPOSED PII</span>}
                          {c.pii === 'HASHED' && <span className="meta-tag gold" style={{ padding: '0 6px', fontSize: 9.5 }}>SHA-256</span>}
                        </div>
                        <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11, color: 'var(--ink-dim)' }}>{c.type}</span>
                      </div>
                      {c.description && <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>{c.description}</div>}
                      {(ups.length > 0 || dns.length > 0) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {ups.map((u) => (
                            <button key={`${u.fromTable}.${u.fromCol}`} onClick={() => { onClose(); onColumnLineage(u.fromTable, u.fromCol); }} style={{ borderRadius: 6, padding: '2px 8px', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10, border: 0, cursor: 'pointer', background: 'var(--surface-hover)', color: 'var(--sky)' }}>
                              ← {u.fromTable}.{u.fromCol}
                            </button>
                          ))}
                          {dns.map((d) => (
                            <button key={`${d.toTable}.${d.toCol}`} onClick={() => { onClose(); onColumnLineage(d.toTable, d.toCol); }} style={{ borderRadius: 6, padding: '2px 8px', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10, border: 0, cursor: 'pointer', background: 'var(--surface-hover)', color: 'var(--ok)' }}>
                              → {d.toTable}.{d.toCol}
                            </button>
                          ))}
                          <button onClick={() => { onClose(); onColumnLineage(node.id, c.name); }} style={{ borderRadius: 6, padding: '2px 8px', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10, fontWeight: 700, border: 0, cursor: 'pointer', marginLeft: 'auto', background: 'rgba(229,9,20,0.22)', color: '#ff7b82' }}>
                            Trace →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'map' && renderUniverseSvg()}

          {tab === 'sql' && (
            <div style={{ position: 'relative' }}>
              <button className="df-btn" style={{ position: 'absolute', right: 10, top: 10, padding: '4px 10px', fontSize: 11 }} onClick={() => copySql(node.sql)}>
                <Copy size={12} /> Copy
              </button>
              <pre className="sql-pre">{node.sql}</pre>
            </div>
          )}

          {tab === 'ol' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {relEvents.length ? relEvents.map((ev, i) => (
                <pre key={i} className="sql-pre" style={{ fontSize: 10.5 }}>{JSON.stringify(ev, null, 2)}</pre>
              )) : <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--ink-dim)', background: 'var(--surface)', borderRadius: 12 }}>No OpenLineage events yet.</div>}
            </div>
          )}

          {related.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 12px', fontSize: 14.5, fontWeight: 700 }}>Connected in {node.universe} &amp; Beyond</h3>
              <div className="grid-cards">
                {related.map((r) => (
                  <DataProductCard
                    key={r.id}
                    node={r}
                    nodes={nodes}
                    edges={edges}
                    grid
                    inList={myList.has(r.id)}
                    bridge={getRelationshipBridge(node.id, r.id, nodes, edges)}
                    onOpen={onOpenDetail}
                    onTrace={(id) => { onClose(); onExplore(id); }}
                    onToggleList={onToggleList}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
