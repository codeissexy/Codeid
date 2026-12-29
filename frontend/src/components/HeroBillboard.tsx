import React from 'react';
import { Info, KeyRound, Play, Plus, Check, Columns3 } from 'lucide-react';
import { DataProductNode, TableEdge } from '../types/catalog';
import { getMetadataProfile } from '../lib/metadata';
import { ConstellationArt } from './ConstellationArt';

interface Props {
  node: DataProductNode;
  nodes: DataProductNode[];
  edges: TableEdge[];
  picks: string[];
  inList: boolean;
  onSelectSpotlight: (id: string) => void;
  onExplore: (id: string) => void;
  onColumnLineage: (id: string, col?: string) => void;
  onOpenDetail: (id: string) => void;
  onRequestAccess: (id: string) => void;
  onToggleList: (id: string) => void;
}

export const HeroBillboard: React.FC<Props> = ({
  node,
  nodes,
  edges,
  picks,
  inList,
  onSelectSpotlight,
  onExplore,
  onColumnLineage,
  onOpenDetail,
  onRequestAccess,
  onToggleList,
}) => {
  const p = getMetadataProfile(node, nodes, edges);

  return (
    <section className="hero">
      <div className="hero-art">
        <ConstellationArt node={node} edges={edges} isHero />
      </div>
      <div className="hero-scrim-l" />
      <div className="hero-scrim-b" />

      <div className="hero-content">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: 4,
              background: 'var(--brand)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              fontWeight: 900,
            }}
          >
            D
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
            SNOWFLAKE MARKETPLACE · {node.universe}
          </span>
          {p.tags.slice(0, 3).map((t) => (
            <span key={t.label} className={`meta-tag ${t.cls}`}>
              {t.label}
            </span>
          ))}
        </div>

        <h1 style={{ margin: 0, fontSize: 'clamp(30px, 4.4vw, 52px)', fontWeight: 900, lineHeight: 1.04, letterSpacing: '-0.025em' }}>
          {node.displayName}
        </h1>
        <div style={{ marginTop: 6, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, color: 'var(--ink-dim)' }}>
          {node.fullName}
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 14px', fontSize: 13, fontWeight: 500 }}>
          <span style={{ color: 'var(--ok)', fontWeight: 700 }}>{node.match}% Quality</span>
          <span style={{ color: 'var(--ink-muted)' }}>★ {node.rating.toFixed(1)}</span>
          <span style={{ color: 'var(--ink-muted)' }}>{node.consumerCount} consumers</span>
          <span style={{ color: 'var(--ink-muted)' }}>{node.rows} rows</span>
          <span style={{ color: 'var(--ink-muted)' }}>{node.refreshCadence}</span>
          <span style={{ color: 'var(--ink-muted)' }}>${p.totalImpactCost.toFixed(0)}/d impact</span>
        </div>

        <p style={{ margin: '14px 0 0', fontSize: 14.5, lineHeight: 1.55, color: 'var(--ink-muted)', maxWidth: 600 }}>
          {p.story}
        </p>

        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-dim)', marginRight: 2 }}>Cast:</span>
          {p.cast.map((c) => (
            <button
              key={c.name}
              className="meta-tag"
              style={{ cursor: 'pointer', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 10.5 }}
              onClick={() => onColumnLineage(node.id, c.name)}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <button className="df-btn cta" onClick={() => onExplore(node.id)}>
            <Play size={15} fill="currentColor" /> Explore Lineage
          </button>
          <button className="df-btn cta2" onClick={() => onColumnLineage(node.id)}>
            <Columns3 size={15} /> Column Lineage
          </button>
          <button className="df-btn cta2" onClick={() => onOpenDetail(node.id)}>
            <Info size={15} /> Story Sheet
          </button>
          {node.accessStatus === 'REQUEST_ACCESS' && (
            <button className="df-btn brand" style={{ padding: '10px 16px' }} onClick={() => onRequestAccess(node.id)}>
              <KeyRound size={14} /> Request Access
            </button>
          )}
          <button className="df-btn cta2" onClick={() => onToggleList(node.id)}>
            {inList ? <Check size={15} /> : <Plus size={15} />}
            {inList ? 'In List' : 'My List'}
          </button>
        </div>
      </div>

      <div className="hide-sm" style={{ position: 'absolute', right: 40, bottom: 42, zIndex: 10, display: 'flex', gap: 6 }}>
        {picks.map((id) => (
          <button
            key={id}
            className={`genre-pill ${id === node.id ? 'active' : ''}`}
            style={{ padding: '5px 11px', fontSize: 11, fontFamily: 'ui-monospace, Menlo, monospace' }}
            onClick={() => onSelectSpotlight(id)}
          >
            {id.replace(/^(fct_|stg_|dim_|ml_)/, '')}
          </button>
        ))}
      </div>
    </section>
  );
};
