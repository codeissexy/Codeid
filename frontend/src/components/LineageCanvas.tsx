import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ColumnEdge, DataProductNode, TableEdge } from '../types/catalog';
import { ENGINE_THEME, traceColumn, traceTable } from '../lib/metadata';

const CARD_W = 232;
const COL_GAP = 104;
const ROW_GAP = 32;
const RANK_LABELS = ['Sources', 'Staging & Dims', 'Core Facts', 'Enrichment', 'Marts & ML', 'BI & Consumption'];

interface Props {
  mode: 'table' | 'column';
  nodes: DataProductNode[];
  edges: TableEdge[];
  columnEdges: ColumnEdge[];
  selectedNodeId: string | null;
  selectedCol: { table: string; col: string } | null;
  onSelectNode: (id: string | null) => void;
  onSelectCol: (col: { table: string; col: string } | null) => void;
  onOpenDetail: (id: string) => void;
}

export const LineageCanvas: React.FC<Props> = ({
  mode,
  nodes,
  edges,
  columnEdges,
  selectedNodeId,
  selectedCol,
  onSelectNode,
  onSelectCol,
  onOpenDetail,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const nodesLayerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [zoom, setZoom] = useState(0.75);
  const [colFilter, setColFilter] = useState<'all' | 'linked' | 'risk'>('all');
  const [overlay, setOverlay] = useState<'clean' | 'sla' | 'pii' | 'cost'>('clean');
  const [wireMarkup, setWireMarkup] = useState('');
  const dragRef = useRef<{ active: boolean; moved: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    moved: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  const getVisCols = (n: DataProductNode) => {
    if (colFilter === 'linked') {
      return n.columns.filter((c) =>
        columnEdges.some((e) => (e.fromTable === n.id && e.fromCol === c.name) || (e.toTable === n.id && e.toCol === c.name))
      );
    }
    if (colFilter === 'risk') return n.columns.filter((c) => c.pii || c.drifted);
    return n.columns;
  };

  const layout = useMemo(() => {
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const ranks = new Map<string, number>();
    const inDeg = new Map<string, number>();
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => {
      ranks.set(n.id, 0);
      inDeg.set(n.id, 0);
      adj.set(n.id, []);
    });
    edges.forEach((e) => {
      if (e.kind === 'ER' || !nodeMap.has(e.from) || !nodeMap.has(e.to)) return;
      adj.get(e.from)!.push(e.to);
      inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
    });
    const q: string[] = [];
    inDeg.forEach((d, id) => {
      if (d === 0) q.push(id);
    });
    while (q.length) {
      const u = q.shift()!;
      const ru = ranks.get(u) || 0;
      for (const v of adj.get(u) || []) {
        if ((ranks.get(v) || 0) < ru + 1) ranks.set(v, ru + 1);
        inDeg.set(v, (inDeg.get(v) || 0) - 1);
        if (inDeg.get(v) === 0) q.push(v);
      }
    }

    const groups = new Map<number, DataProductNode[]>();
    nodes.forEach((n) => {
      const r = ranks.get(n.id) || 0;
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r)!.push(n);
    });
    const sorted = Array.from(groups.keys()).sort((a, b) => a - b);
    const getH = (n: DataProductNode) => (mode === 'table' ? 78 : 58 + Math.max(1, getVisCols(n).length) * 29 + 10);

    let maxH = 0;
    const cH = new Map<number, number>();
    sorted.forEach((r) => {
      const l = groups.get(r)!;
      const h = l.reduce((a, n) => a + getH(n), 0) + Math.max(0, l.length - 1) * ROW_GAP;
      cH.set(r, h);
      maxH = Math.max(maxH, h);
    });

    const positioned = new Map<string, { x: number; y: number; h: number }>();
    const bands: Array<{ label: string; x: number; y: number; w: number; h: number }> = [];
    sorted.forEach((r, ci) => {
      const l = groups.get(r)!;
      const cx = 48 + ci * (CARD_W + COL_GAP);
      let y = 68 + (maxH - (cH.get(r) || 0)) / 2;
      for (const n of l) {
        const h = getH(n);
        positioned.set(n.id, { x: cx, y, h });
        y += h + ROW_GAP;
      }
      bands.push({ label: RANK_LABELS[ci] || `Layer ${ci + 1}`, x: cx - 16, y: 48, w: CARD_W + 32, h: Math.max(maxH, 120) + 40 });
    });
    return { positioned, bands };
  }, [nodes, edges, columnEdges, mode, colFilter]);

  const cTrace = useMemo(
    () => (mode === 'column' && selectedCol ? traceColumn(selectedCol.table, selectedCol.col, columnEdges) : null),
    [mode, selectedCol, columnEdges]
  );
  const tTrace = useMemo(() => (!cTrace && selectedNodeId ? traceTable(selectedNodeId, edges) : null), [cTrace, selectedNodeId, edges]);

  const fitToScreen = () => {
    const vp = viewportRef.current;
    if (!vp || !layout.bands.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const g of layout.bands) {
      x0 = Math.min(x0, g.x);
      y0 = Math.min(y0, g.y - 28);
      x1 = Math.max(x1, g.x + g.w);
      y1 = Math.max(y1, g.y + g.h);
    }
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const s = Math.max(0.42, Math.min(1.06, Math.min((vw - 88) / Math.max(1, x1 - x0), (vh - 124) / Math.max(1, y1 - y0))));
    setZoom(s);
    setPan({ x: (vw - (x1 - x0) * s) / 2 - x0 * s, y: (vh - 52 - (y1 - y0) * s) / 2 - y0 * s });
  };

  useEffect(() => {
    const id = requestAnimationFrame(fitToScreen);
    return () => cancelAnimationFrame(id);
  }, [mode, layout.bands.length]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      let paths = '';
      let labels = '';
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      if (mode === 'table') {
        for (const e of edges) {
          const pa = layout.positioned.get(e.from);
          const pb = layout.positioned.get(e.to);
          const na = nodeMap.get(e.from);
          const nb = nodeMap.get(e.to);
          if (!pa || !pb || !na || !nb) continue;
          const same = Math.abs(pa.x - pb.x) < 10;
          const x1 = pa.x + CARD_W;
          const y1 = pa.y + 39;
          const x2 = same ? pb.x + CARD_W : pb.x;
          const y2 = pb.y + 39;
          const d = same
            ? `M ${x1} ${y1} C ${x1 + 32} ${y1}, ${x2 + 32} ${y2}, ${x2} ${y2}`
            : `M ${x1} ${y1} C ${x1 + Math.max(46, Math.abs(x2 - x1) * 0.48)} ${y1}, ${x2 - Math.max(46, Math.abs(x2 - x1) * 0.48)} ${y2}, ${x2} ${y2}`;
          const act = tTrace && tTrace.edgeKeys.has(`${e.from}->${e.to}`);
          const dim = tTrace && !act;
          const isBreach = overlay === 'sla' && (nb.status === 'BREACH' || nb.status === 'AT_RISK');
          const isPii = overlay === 'pii' && e.from === 'users' && e.to === 'dim_users';
          const w = Math.max(1.4, Math.min(3.2, Math.log10(Math.max(1000, na.num || 1e5)) - 3.5));
          paths += `<path class="wire-path ${dim ? 'dimmed' : act || isBreach || isPii ? 'active' : ''}" d="${d}" style="stroke-width:${act ? Math.max(2.6, w) : w}px;" />`;
        }
      } else {
        const container = nodesLayerRef.current;
        if (!container) return;
        const rowPos = new Map<string, { lx: number; rx: number; y: number }>();
        container.querySelectorAll<HTMLElement>('.node-card').forEach((cEl) => {
          const tid = cEl.dataset.nodeid!;
          const pos = layout.positioned.get(tid);
          if (!pos) return;
          cEl.querySelectorAll<HTMLElement>('.col-row').forEach((rEl) => {
            rowPos.set(`${tid}.${rEl.dataset.colname}`, {
              lx: pos.x,
              rx: pos.x + CARD_W,
              y: pos.y + rEl.offsetTop + rEl.offsetHeight / 2,
            });
          });
        });

        for (const ce of columnEdges) {
          const pa = rowPos.get(`${ce.fromTable}.${ce.fromCol}`);
          const pb = rowPos.get(`${ce.toTable}.${ce.toCol}`);
          if (!pa || !pb) continue;
          const act = cTrace && cTrace.edgeKeys.has(`${ce.fromTable}.${ce.fromCol}->${ce.toTable}.${ce.toCol}`);
          const dim = cTrace && !act;
          const same = Math.abs(pa.lx - pb.lx) < 10;
          const d = same
            ? `M ${pa.rx} ${pa.y} C ${pa.rx + 34} ${pa.y}, ${pb.rx + 34} ${pb.y}, ${pb.rx} ${pb.y}`
            : `M ${pa.rx} ${pa.y} C ${pa.rx + Math.max(44, Math.abs(pb.lx - pa.rx) * 0.5)} ${pa.y}, ${pb.lx - Math.max(44, Math.abs(pb.lx - pa.rx) * 0.5)} ${pb.y}, ${pb.lx} ${pb.y}`;
          paths += `<path class="wire-path ${dim ? 'dimmed' : act ? 'active' : overlay === 'pii' && ce.transform === 'HASH' ? 'warn' : ''}" d="${d}" ${!act && !cTrace ? 'stroke-opacity="0.62"' : ''} />`;
          if (act && ce.transform && ce.transform !== 'DIRECT') {
            const txt = ce.transform === 'HASH' ? 'SHA256' : ce.transform;
            const tw = txt.length * 6.6 + 12;
            const mx = same ? pa.rx + 26 : (pa.rx + pb.lx) / 2;
            const my = (pa.y + pb.y) / 2;
            labels += `<g><rect class="wire-label-bg" x="${mx - tw / 2}" y="${my - 8.5}" width="${tw}" height="17" rx="5"/><text class="wire-label-text" x="${mx}" y="${my + 0.5}">${txt}</text></g>`;
          }
        }
      }
      setWireMarkup(paths + labels);
    });
  }, [mode, nodes, edges, columnEdges, layout, cTrace, tTrace, overlay]);

  return (
    <section
      ref={viewportRef}
      className="lineage-viewport"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.node-card, button, select')) return;
        dragRef.current = { active: true, moved: false, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.sx;
        const dy = e.clientY - dragRef.current.sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) dragRef.current.moved = true;
        setPan({ x: dragRef.current.px + dx, y: dragRef.current.py + dy });
      }}
      onPointerUp={() => {
        if (dragRef.current.active && !dragRef.current.moved) {
          onSelectCol(null);
          onSelectNode(null);
        }
        dragRef.current.active = false;
      }}
      onWheel={(e) => {
        const vp = viewportRef.current;
        if (!vp) return;
        const r = vp.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const nz = Math.max(0.35, Math.min(2.2, zoom * (e.deltaY > 0 ? 0.9 : 1.11)));
        const rt = nz / zoom;
        setPan({ x: mx - (mx - pan.x) * rt, y: my - (my - pan.y) * rt });
        setZoom(nz);
      }}
    >
      <div className="lineage-stage" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
        {layout.bands.map((g) => (
          <div key={g.label} className="rank-band" style={{ left: g.x, top: g.y, width: g.w, height: g.h }}>
            <span className="rank-label">{g.label}</span>
          </div>
        ))}
        <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: wireMarkup }} />
        <div ref={nodesLayerRef}>
          {nodes.map((n) => {
            const pos = layout.positioned.get(n.id);
            if (!pos) return null;
            const th = ENGINE_THEME[n.engine] || ENGINE_THEME.SNOWFLAKE;
            const topC =
              overlay === 'sla'
                ? n.status === 'BREACH'
                  ? 'var(--brand)'
                  : n.status === 'DRIFT' || n.status === 'AT_RISK'
                  ? 'var(--warn)'
                  : 'var(--ok)'
                : overlay === 'pii'
                ? n.columns.some((c) => c.pii === 'EXPOSED')
                  ? 'var(--brand)'
                  : n.columns.some((c) => c.pii === 'HASHED')
                  ? 'var(--warn)'
                  : 'var(--ok)'
                : overlay === 'cost'
                ? n.cost >= 80
                  ? 'var(--brand)'
                  : n.cost >= 45
                  ? 'var(--warn)'
                  : 'var(--ok)'
                : th.accent;
            const dim = cTrace ? !cTrace.nodes.has(n.id) : tTrace ? !tTrace.nodes.has(n.id) : false;
            const inTrace = Boolean(cTrace && cTrace.nodes.has(n.id) && selectedNodeId !== n.id);
            return (
              <div
                key={n.id}
                data-nodeid={n.id}
                className={`node-card${mode === 'column' ? ' expanded' : ''}${selectedNodeId === n.id ? ' selected' : ''}${inTrace ? ' in-trace' : ''}${dim ? ' dimmed' : ''}`}
                style={{ left: pos.x, top: pos.y, width: CARD_W, borderTop: `2.5px solid ${topC}` }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('.col-row')) return;
                  e.stopPropagation();
                  onSelectCol(null);
                  onSelectNode(n.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onOpenDetail(n.id);
                }}
              >
                <div className="node-head">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 9.5, fontWeight: 700 }}>
                    <span style={{ color: topC }}>{n.engine}</span>
                    <span style={{ color: 'var(--ink-dim)' }}>{n.universe}</span>
                  </div>
                  <div style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {n.id}
                  </div>
                  <div style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 10, color: 'var(--ink-dim)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{n.rows}</span>
                    <span>{n.consumerCount} users</span>
                  </div>
                </div>
                {mode === 'column' && (
                  <div style={{ padding: '4px 0' }}>
                    {getVisCols(n).map((c) => {
                      const isA = selectedCol?.table === n.id && selectedCol.col === c.name;
                      const isT = Boolean(cTrace && cTrace.cols.has(`${n.id}.${c.name}`));
                      const hIn = columnEdges.some((e) => e.toTable === n.id && e.toCol === c.name);
                      const hOut = columnEdges.some((e) => e.fromTable === n.id && e.fromCol === c.name);
                      return (
                        <div
                          key={c.name}
                          data-colname={c.name}
                          className={`col-row${isA ? ' active' : isT ? ' traced' : ''}${cTrace && !isT ? ' dimmed' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isA) onSelectCol(null);
                            else {
                              onSelectCol({ table: n.id, col: c.name });
                              onSelectNode(n.id);
                            }
                          }}
                        >
                          {hIn && <span className="col-port left" />}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                            {c.pii === 'EXPOSED' && <span style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--brand)', flexShrink: 0 }} />}
                            {(c.pii === 'HASHED' || c.drifted) && <span style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--warn)', flexShrink: 0 }} />}
                          </div>
                          <span style={{ fontSize: 10, color: 'var(--ink-dim)' }}>{c.type.replace(/\(.*\)/, '')}</span>
                          {hOut && <span className="col-port right" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {(selectedCol || selectedNodeId) && (
        <div
          className="glass-pill"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 16,
            transform: 'translateX(-50%)',
            zIndex: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            borderRadius: 999,
            padding: '7px 16px',
            fontSize: 12,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: 99, background: 'var(--brand)' }} />
          <span style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontWeight: 700 }}>
            {selectedCol ? `${selectedCol.table}.${selectedCol.col}` : selectedNodeId}
          </span>
          {selectedNodeId && (
            <button
              onClick={() => onOpenDetail(selectedNodeId)}
              style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--ink-muted)', textDecoration: 'underline', fontSize: 11, fontWeight: 600 }}
            >
              Story Sheet
            </button>
          )}
          <button
            onClick={() => {
              onSelectCol(null);
              onSelectNode(null);
            }}
            style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--brand)', textDecoration: 'underline', fontSize: 11, fontWeight: 600 }}
          >
            Clear
          </button>
        </div>
      )}

      <div className="glass-pill" style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 20, display: 'flex', alignItems: 'center', gap: 4, borderRadius: 12, padding: 4 }}>
        <button className="df-btn" style={{ border: 0, background: 'transparent', padding: '4px 8px' }} onClick={() => setZoom((z) => Math.max(0.35, z * 0.84))}>−</button>
        <span style={{ width: 42, textAlign: 'center', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 11, color: 'var(--ink-muted)' }}>{Math.round(zoom * 100)}%</span>
        <button className="df-btn" style={{ border: 0, background: 'transparent', padding: '4px 8px' }} onClick={() => setZoom((z) => Math.min(2.2, z * 1.18))}>+</button>
        <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 2px' }} />
        <button className="df-btn" style={{ border: 0, background: 'transparent', padding: '4px 8px' }} onClick={fitToScreen}>Fit</button>
      </div>

      <div style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 20, display: 'flex', gap: 8, alignItems: 'center' }}>
        {mode === 'column' && (
          <div className="glass-pill" style={{ display: 'flex', gap: 2, padding: 4, borderRadius: 12 }}>
            {(['all', 'linked', 'risk'] as const).map((f) => (
              <button
                key={f}
                className="df-btn"
                style={{ border: 0, padding: '4px 10px', fontSize: 11, background: colFilter === f ? 'var(--brand-soft)' : 'transparent', color: colFilter === f ? 'var(--brand)' : 'var(--ink-muted)' }}
                onClick={() => setColFilter(f)}
              >
                {f === 'all' ? 'All' : f === 'linked' ? 'Linked' : 'PII / Drift'}
              </button>
            ))}
          </div>
        )}
        <select
          className="glass-pill"
          value={overlay}
          onChange={(e) => setOverlay(e.target.value as typeof overlay)}
          style={{ borderRadius: 12, padding: '7px 12px', fontSize: 12, color: 'var(--ink)', outline: 'none', cursor: 'pointer' }}
        >
          <option value="clean">Overlay: Clean</option>
          <option value="sla">Overlay: SLA Health</option>
          <option value="pii">Overlay: PII &amp; Risk</option>
          <option value="cost">Overlay: Cost $/d</option>
        </select>
      </div>
    </section>
  );
};
