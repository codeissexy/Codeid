import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Columns3,
  KeyRound,
  LayoutGrid,
  List,
  Lock,
  Play,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { ColumnEdge, DataProductNode, TableEdge } from '../types/catalog';
import { getMetadataProfile } from '../lib/metadata';
import { DataProductCard } from './DataProductCard';

interface Props {
  nodes: DataProductNode[];
  edges: TableEdge[];
  columnEdges: ColumnEdge[];
  myList: Set<string>;
  modeLabel: string;
  onOpenDetail: (id: string) => void;
  onExploreTable: (id: string) => void;
  onExploreCol: (id: string, col?: string) => void;
  onRequestAccess: (id: string) => void;
  onToggleList: (id: string) => void;
  onGoMarketplace: () => void;
}

type AccessFilter = 'all' | 'granted' | 'available' | 'request' | 'certified' | 'pii';
type SortOption = 'popular' | 'impact' | 'rating' | 'alpha' | 'fresh';
type LayoutMode = 'grid' | 'table';

export const HomePage: React.FC<Props> = ({
  nodes,
  edges,
  columnEdges,
  myList,
  modeLabel,
  onOpenDetail,
  onExploreTable,
  onExploreCol,
  onRequestAccess,
  onToggleList,
  onGoMarketplace,
}) => {
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<string>('all');
  const [accessFilter, setAccessFilter] = useState<AccessFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const [layout, setLayout] = useState<LayoutMode>('grid');

  const stats = useMemo(() => {
    const certified = nodes.filter((n) => n.certification === 'GOLD' || n.certification === 'CERTIFIED').length;
    const ready = nodes.filter((n) => n.accessStatus === 'GRANTED' || n.accessStatus === 'AVAILABLE').length;
    const totalConsumers = nodes.reduce((s, n) => s + (n.consumerCount || 0), 0);
    return { total: nodes.length, certified, ready, totalConsumers, cols: columnEdges.length };
  }, [nodes, columnEdges]);

  const domains = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of nodes) {
      map.set(n.universe, (map.get(n.universe) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [nodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = nodes.filter((n) => {
      if (domain !== 'all' && n.universe !== domain) return false;
      if (accessFilter === 'granted' && n.accessStatus !== 'GRANTED') return false;
      if (accessFilter === 'available' && n.accessStatus !== 'AVAILABLE') return false;
      if (accessFilter === 'request' && n.accessStatus !== 'REQUEST_ACCESS') return false;
      if (accessFilter === 'certified' && n.certification !== 'GOLD' && n.certification !== 'CERTIFIED') return false;
      if (accessFilter === 'pii' && !n.columns.some((c) => c.pii)) return false;

      if (q) {
        const hay = [
          n.id,
          n.displayName,
          n.fullName,
          n.listingName || '',
          n.universe,
          n.owner,
          n.stewardEmail,
          n.desc,
          n.grain,
          ...n.glossaryTerms,
          ...n.businessUseCases,
          ...n.columns.map((c) => `${c.name} ${c.description || ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'popular') return (b.consumerCount || 0) - (a.consumerCount || 0);
      if (sortBy === 'impact') {
        return getMetadataProfile(b, nodes, edges).blastScore - getMetadataProfile(a, nodes, edges).blastScore;
      }
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'fresh') return (a.fresh || 0) - (b.fresh || 0);
      return a.displayName.localeCompare(b.displayName);
    });
    return sorted;
  }, [nodes, edges, query, domain, accessFilter, sortBy]);

  const clearAllFilters = () => {
    setQuery('');
    setDomain('all');
    setAccessFilter('all');
  };

  const hasFilters = Boolean(query.trim() || domain !== 'all' || accessFilter !== 'all');

  const renderAccessBadge = (status: DataProductNode['accessStatus']) => {
    if (status === 'GRANTED') {
      return (
        <span className="meta-tag ok">
          <CheckCircle2 size={11} /> Ready
        </span>
      );
    }
    if (status === 'REQUEST_ACCESS') {
      return (
        <span className="meta-tag gold">
          <Lock size={11} /> Request Access
        </span>
      );
    }
    return <span className="meta-tag sky">Available</span>;
  };

  const renderCertBadge = (cert: DataProductNode['certification']) => {
    if (cert === 'GOLD') return <span className="meta-tag gold">GOLD</span>;
    if (cert === 'CERTIFIED') return <span className="meta-tag ok">CERTIFIED</span>;
    if (cert === 'BETA') return <span className="meta-tag sky">BETA</span>;
    return <span className="meta-tag">INTERNAL</span>;
  };

  return (
    <div className="home-landing">
      {/* Compact Cinema Welcome Header */}
      <section className="home-hero">
        <div className="home-hero-glow" />
        <div className="home-hero-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <span className="home-d-badge">D</span>
            <span className="home-eyebrow">SNOWFLAKE INTERNAL MARKETPLACE · {modeLabel.toUpperCase()}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ maxWidth: 680 }}>
              <h1 className="home-title">Discover trusted data products</h1>
              <p className="home-subtitle">
                Browse every internal listing in one place—preview descriptions, column comments, lineage, and request access in a single click.
              </p>
            </div>
            <button className="df-btn cta2" style={{ padding: '9px 16px', fontSize: 12.5 }} onClick={onGoMarketplace}>
              <Sparkles size={14} /> Explore Curated Shelves
            </button>
          </div>

          {/* Inline Live Search Bar */}
          <div className="home-search-wrap">
            <Search size={17} color="var(--brand)" style={{ flexShrink: 0 }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search data products, Snowflake tables, columns, glossary terms, or owners…"
              className="home-search-input"
              aria-label="Search data products"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--ink-dim)', display: 'flex', padding: 4 }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Compact Trust Metrics Strip */}
          <div className="home-kpi-strip">
            <div className="home-kpi">
              <span className="home-kpi-val">{stats.total}</span>
              <span className="home-kpi-lbl">Data Products</span>
            </div>
            <div className="home-kpi">
              <span className="home-kpi-val" style={{ color: 'var(--warn)' }}>{stats.certified}</span>
              <span className="home-kpi-lbl">Gold &amp; Certified</span>
            </div>
            <div className="home-kpi">
              <span className="home-kpi-val" style={{ color: 'var(--ok)' }}>{stats.ready}</span>
              <span className="home-kpi-lbl">Preview / Ready</span>
            </div>
            <div className="home-kpi">
              <span className="home-kpi-val" style={{ color: 'var(--sky)' }}>{stats.totalConsumers.toLocaleString()}</span>
              <span className="home-kpi-lbl">Active Consumers</span>
            </div>
            <div className="home-kpi">
              <span className="home-kpi-val">{stats.cols}</span>
              <span className="home-kpi-lbl">Column Lineage Links</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="home-body">
        {/* Domain / Universe Browser */}
        <section style={{ marginBottom: 26 }}>
          <div className="home-sec-head">
            <h2 className="home-sec-title">Browse by Domain</h2>
          </div>
          <div className="home-domain-grid">
            <button
              className={`home-domain-tile${domain === 'all' ? ' active' : ''}`}
              onClick={() => setDomain('all')}
            >
              <span className="home-domain-name">All Domains</span>
              <span className="home-domain-count">{nodes.length} products</span>
            </button>
            {domains.map(([name, count]) => (
              <button
                key={name}
                className={`home-domain-tile${domain === name ? ' active' : ''}`}
                onClick={() => setDomain(domain === name ? 'all' : name)}
              >
                <span className="home-domain-name">{name}</span>
                <span className="home-domain-count">
                  {count} {count === 1 ? 'product' : 'products'}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* All Data Products Directory */}
        <section>
          <div className="home-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 className="home-sec-title" style={{ margin: 0 }}>
                All Data Products{' '}
                <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, fontWeight: 600, color: 'var(--ink-dim)' }}>
                  ({filtered.length})
                </span>
              </h2>
              {hasFilters && (
                <button
                  onClick={clearAllFilters}
                  className="df-btn"
                  style={{ padding: '4px 10px', fontSize: 11, color: 'var(--brand)', borderColor: 'rgba(229,9,20,0.35)' }}
                >
                  Clear filters
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="df-btn"
                style={{ padding: '6px 10px', fontSize: 12, cursor: 'pointer' }}
                aria-label="Sort data products"
              >
                <option value="popular">Sort: Most Popular</option>
                <option value="impact">Sort: Highest Impact</option>
                <option value="rating">Sort: Top Rated</option>
                <option value="fresh">Sort: Freshest First</option>
                <option value="alpha">Sort: Name (A–Z)</option>
              </select>

              <div className="home-view-toggle" role="group" aria-label="View layout">
                <button
                  className={`home-view-btn${layout === 'grid' ? ' active' : ''}`}
                  onClick={() => setLayout('grid')}
                  title="Card view"
                  aria-label="Card view"
                >
                  <LayoutGrid size={14} /> Cards
                </button>
                <button
                  className={`home-view-btn${layout === 'table' ? ' active' : ''}`}
                  onClick={() => setLayout('table')}
                  title="Table directory view"
                  aria-label="Table view"
                >
                  <List size={14} /> Table
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 16, scrollbarWidth: 'none' }}>
            {([
              ['all', 'All'],
              ['certified', 'Gold & Certified'],
              ['granted', 'Ready in Snowsight'],
              ['available', 'Available'],
              ['request', 'Request Access'],
              ['pii', 'Contains PII / Masked'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                className={`genre-pill${accessFilter === key ? ' active' : ''}`}
                onClick={() => setAccessFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="home-empty">
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>No data products match your filters</div>
              <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 14 }}>
                Try broadening your search term or resetting the domain/access filters.
              </div>
              <button className="df-btn brand" onClick={clearAllFilters}>Reset Filters</button>
            </div>
          ) : layout === 'grid' ? (
            <div className="grid-cards">
              {filtered.map((n) => (
                <DataProductCard
                  key={n.id}
                  node={n}
                  nodes={nodes}
                  edges={edges}
                  grid
                  inList={myList.has(n.id)}
                  onOpen={onOpenDetail}
                  onTrace={onExploreTable}
                  onToggleList={onToggleList}
                />
              ))}
            </div>
          ) : (
            <div className="home-table-wrap studio-scroll">
              <table className="home-table">
                <thead>
                  <tr>
                    <th>Data Product</th>
                    <th>Domain</th>
                    <th>Certification</th>
                    <th>Access</th>
                    <th>Freshness</th>
                    <th>Volume</th>
                    <th>Consumers</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((n) => {
                    const hasPii = n.columns.some((c) => c.pii === 'EXPOSED');
                    const isMasked = n.columns.some((c) => c.pii === 'HASHED');
                    return (
                      <tr key={n.id} onClick={() => onOpenDetail(n.id)}>
                        <td>
                          <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                            {n.displayName}
                            {hasPii && (
                              <span title="Contains exposed PII column" style={{ color: 'var(--brand)', display: 'inline-flex' }}>
                                <ShieldAlert size={13} />
                              </span>
                            )}
                            {!hasPii && isMasked && (
                              <span className="meta-tag gold" style={{ padding: '0 5px', fontSize: 9 }}>MASKED</span>
                            )}
                          </div>
                          <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11, color: 'var(--ink-dim)', marginTop: 2 }}>
                            {n.fullName}
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{n.universe}</span>
                        </td>
                        <td>{renderCertBadge(n.certification)}</td>
                        <td>{renderAccessBadge(n.accessStatus)}</td>
                        <td>
                          <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 12 }}>{n.fresh}m ago</div>
                          <div style={{ fontSize: 10.5, color: 'var(--ink-dim)' }}>{n.refreshCadence}</div>
                        </td>
                        <td>
                          <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 12 }}>{n.rows}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--ink-dim)' }}>{n.columns.length} cols</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                            <Users size={12} color="var(--ink-dim)" /> {n.consumerCount}
                            <span style={{ color: 'var(--warn)', display: 'inline-flex', alignItems: 'center', gap: 2, marginLeft: 4 }}>
                              <Star size={11} fill="currentColor" /> {n.rating.toFixed(1)}
                            </span>
                          </div>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                            <button className="df-btn" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => onExploreTable(n.id)} title="Data Lineage">
                              <Play size={11} /> Lineage
                            </button>
                            <button className="df-btn" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => onExploreCol(n.id)} title="Column Lineage">
                              <Columns3 size={11} />
                            </button>
                            {n.accessStatus === 'REQUEST_ACCESS' && (
                              <button className="df-btn brand" style={{ padding: '5px 9px', fontSize: 11 }} onClick={() => onRequestAccess(n.id)}>
                                <KeyRound size={11} /> Request
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
