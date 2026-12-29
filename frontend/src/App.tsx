import React, { useEffect, useMemo, useState } from 'react';
import { Database, Moon, RefreshCw, Search, Sun } from 'lucide-react';
import { AccessRequestRecord, CatalogResponse, DataProductNode } from './types/catalog';
import { fetchCatalog } from './lib/api';
import { getMetadataProfile, getRelationshipBridge } from './lib/metadata';
import { HeroBillboard } from './components/HeroBillboard';
import { HomePage } from './components/HomePage';
import { DataProductCard } from './components/DataProductCard';
import { LineageCanvas } from './components/LineageCanvas';
import { StorySheet } from './components/StorySheet';
import { RequestAccessModal } from './components/RequestAccessModal';
import { SearchModal } from './components/SearchModal';

type ViewMode = 'landing' | 'home' | 'table' | 'column' | 'mylist';

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [view, setView] = useState<ViewMode>('landing');
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [genre, setGenre] = useState('all');
  const [spotlightId, setSpotlightId] = useState('fct_watch_sessions');
  const [recentId, setRecentId] = useState('dim_users');
  const [myList, setMyList] = useState<Set<string>>(() => new Set(['dim_users', 'fct_watch_sessions', 'ml_churn_features']));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedCol, setSelectedCol] = useState<{ table: string; col: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [accessProductId, setAccessProductId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const loadCatalog = async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCatalog(refresh);
      setCatalog(data);
      if (data.nodes.length && !data.nodes.some((n) => n.id === spotlightId)) {
        setSpotlightId(data.nodes[0].id);
      }
      if (data.nodes.length && !data.nodes.some((n) => n.id === recentId)) {
        setRecentId(data.nodes[0].id);
      }
      if (refresh) notify(`Refreshed ${data.nodes.length} marketplace products`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Dataflix backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setAccessProductId(null);
        setDetailId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nodes = catalog?.nodes || [];
  const edges = catalog?.edges || [];
  const columnEdges = catalog?.columnEdges || [];

  const toggleList = (id: string) => {
    setMyList((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        notify(`Removed ${id} from My List`);
      } else {
        next.add(id);
        notify(`Added ${id} to My List`);
      }
      return next;
    });
  };

  const openDetail = (id: string) => {
    setRecentId(id);
    setDetailId(id);
  };

  const exploreTable = (id: string) => {
    setRecentId(id);
    setSelectedNodeId(id);
    setSelectedCol(null);
    setView('table');
  };

  const exploreCol = (id: string, col?: string) => {
    setRecentId(id);
    setSelectedNodeId(id);
    setSelectedCol(col ? { table: id, col } : null);
    setView('column');
  };

  const handleAccessCreated = (rec: AccessRequestRecord) => {
    setCatalog((prev) => (prev ? { ...prev, accessRequests: [rec, ...prev.accessRequests] } : prev));
    notify(`Access request ${rec.requestId} submitted`);
  };

  const spotNode = useMemo(() => nodes.find((n) => n.id === spotlightId) || nodes[0], [nodes, spotlightId]);
  const detailNode = useMemo(() => (detailId ? nodes.find((n) => n.id === detailId) || null : null), [nodes, detailId]);
  const accessNode = useMemo(() => (accessProductId ? nodes.find((n) => n.id === accessProductId) || null : null), [nodes, accessProductId]);

  const shelves = useMemo(() => {
    if (!nodes.length) return null;
    const anchor = nodes.find((n) => n.id === recentId) || nodes[0];
    const relSet = Array.from(
      new Set([
        ...edges.filter((e) => e.from === anchor.id).map((e) => e.to),
        ...edges.filter((e) => e.to === anchor.id).map((e) => e.from),
        ...nodes.filter((n) => n.id !== anchor.id && n.columns.some((c) => c.name === 'user_id') && anchor.columns.some((c) => c.name === 'user_id')).map((n) => n.id),
      ])
    )
      .map((id) => nodes.find((n) => n.id === id))
      .filter(Boolean) as DataProductNode[];

    return {
      anchor,
      certified: nodes.filter((n) => n.certification === 'GOLD' || n.certification === 'CERTIFIED'),
      related: relSet,
      topImpact: [...nodes].sort((a, b) => getMetadataProfile(b, nodes, edges).blastScore - getMetadataProfile(a, nodes, edges).blastScore).slice(0, 6),
      byUserKey: nodes.filter((n) => n.columns.some((c) => c.name === 'user_id')),
      piiVaults: nodes.filter((n) => n.columns.some((c) => c.pii)),
      needsAttention: nodes.filter((n) => n.status !== 'HEALTHY' || n.fresh > n.slaTarget || n.accessStatus === 'REQUEST_ACCESS'),
    };
  }, [nodes, edges, recentId]);

  const filteredNodes = useMemo(() => {
    return nodes.filter((n) => {
      if (genre === 'certified') return n.certification === 'GOLD' || n.certification === 'CERTIFIED';
      if (genre === 'granted') return n.accessStatus === 'GRANTED';
      if (genre === 'request') return n.accessStatus === 'REQUEST_ACCESS';
      if (genre === 'pii') return n.columns.some((c) => c.pii);
      if (genre === 'join:user_id') return n.columns.some((c) => c.name === 'user_id');
      if (genre === 'Z1' || genre === 'Z2' || genre === 'Z3') return n.tier === genre;
      return true;
    });
  }, [nodes, genre]);

  return (
    <div className="df-app" data-theme={theme}>
      <header className="topnav">
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, minWidth: 0 }}>
          <button
            onClick={() => {
              setGenre('all');
              setView('landing');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}
          >
            <span style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--brand)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 14 }}>D</span>
            <span className="brand-word hide-sm">Dataflix</span>
          </button>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <button className={`nav-link${view === 'landing' ? ' active' : ''}`} onClick={() => setView('landing')}>Home</button>
            <button className={`nav-link${view === 'home' ? ' active' : ''}`} onClick={() => setView('home')}>Marketplace</button>
            <button className={`nav-link${view === 'table' ? ' active' : ''}`} onClick={() => setView('table')}>Data Lineage</button>
            <button className={`nav-link${view === 'column' ? ' active' : ''}`} onClick={() => setView('column')}>Column Lineage</button>
            <button className={`nav-link${view === 'mylist' ? ' active' : ''}`} onClick={() => setView('mylist')}>
              My List {myList.size > 0 && <span style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11, color: 'var(--ink-dim)' }}>({myList.size})</span>}
            </button>
          </nav>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {catalog && (
            <span className="meta-tag hide-sm" title={`Warehouse: ${catalog.warehouse || 'N/A'} | DB: ${catalog.database || 'N/A'}`}>
              <Database size={12} color={catalog.mode === 'snowflake' ? 'var(--ok)' : 'var(--sky)'} />
              {catalog.mode === 'snowflake' ? `Snowflake · ${catalog.database}` : 'SPCS Demo Mode'}
            </span>
          )}
          <button className="df-btn" onClick={() => loadCatalog(true)} title="Refresh Snowflake metadata">
            <RefreshCw size={13} />
            <span className="hide-sm">Sync</span>
          </button>
          <button className="df-btn" onClick={() => setSearchOpen(true)} title="Search (⌘K)">
            <Search size={14} />
            <span className="hide-sm" style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11, color: 'var(--ink-dim)' }}>⌘K</span>
          </button>
          <button className="df-btn" style={{ padding: '7px 9px' }} onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      {loading && (
        <div style={{ position: 'absolute', inset: '60px 0 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-muted)', fontSize: 14 }}>
          Loading Snowflake Internal Marketplace catalog…
        </div>
      )}

      {!loading && error && (
        <div style={{ position: 'absolute', inset: '60px 0 0 0', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center', color: 'var(--err)' }}>
          <div>{error}</div>
          <button className="df-btn" onClick={() => loadCatalog(true)}>Retry</button>
        </div>
      )}

      {!loading && !error && catalog && (view === 'landing' || view === 'home' || view === 'mylist') && (
        <main className="home-scroll">
          {view === 'landing' ? (
            <HomePage
              nodes={nodes}
              edges={edges}
              columnEdges={columnEdges}
              myList={myList}
              modeLabel={catalog.mode === 'snowflake' ? `Live · ${catalog.database}` : 'SPCS Demo Mode'}
              onOpenDetail={openDetail}
              onExploreTable={exploreTable}
              onExploreCol={exploreCol}
              onRequestAccess={setAccessProductId}
              onToggleList={toggleList}
              onGoMarketplace={() => setView('home')}
            />
          ) : view === 'mylist' ? (
            <div style={{ padding: '92px 40px 40px' }}>
              <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900 }}>My List</h1>
              <p style={{ margin: '6px 0 24px', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Saved Snowflake Internal Marketplace products and pending access requests ({catalog.accessRequests.length}).
              </p>
              <div className="grid-cards">
                {Array.from(myList)
                  .map((id) => nodes.find((n) => n.id === id))
                  .filter(Boolean)
                  .map((n) => (
                    <DataProductCard key={n!.id} node={n!} nodes={nodes} edges={edges} grid inList onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                  ))}
              </div>
              {catalog.accessRequests.length > 0 && (
                <div style={{ marginTop: 32 }}>
                  <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>Pending Access Requests</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {catalog.accessRequests.map((r) => (
                      <div key={r.requestId} style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{r.requestId} · {r.fullName}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--ink-dim)' }}>{r.requester} → {r.roleName}</div>
                        </div>
                        <span className="meta-tag gold">{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {spotNode && (
                <HeroBillboard
                  node={spotNode}
                  nodes={nodes}
                  edges={edges}
                  picks={['fct_watch_sessions', 'dim_users', 'mart_content_kpi', 'ml_churn_features'].filter((id) => nodes.some((n) => n.id === id))}
                  inList={myList.has(spotNode.id)}
                  onSelectSpotlight={setSpotlightId}
                  onExplore={exploreTable}
                  onColumnLineage={exploreCol}
                  onOpenDetail={openDetail}
                  onRequestAccess={setAccessProductId}
                  onToggleList={toggleList}
                />
              )}

              <div className="genre-row">
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
                  {[
                    ['all', 'All Products'],
                    ['certified', 'Gold & Certified'],
                    ['granted', 'Ready in Snowsight'],
                    ['request', 'Request Access'],
                    ['pii', 'PII Vaults'],
                    ['join:user_id', 'Joined on user_id'],
                    ['Z3', 'Executive & ML'],
                  ].map(([k, lbl]) => (
                    <button key={k} className={`genre-pill${genre === k ? ' active' : ''}`} onClick={() => setGenre(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <span className="hide-sm" style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11.5, color: 'var(--ink-dim)' }}>
                  {nodes.length} products · {columnEdges.length} column links
                </span>
              </div>

              {genre !== 'all' ? (
                <div style={{ padding: '20px 40px' }}>
                  <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 14 }}>{filteredNodes.length} matching data product(s)</div>
                  <div className="grid-cards">
                    {filteredNodes.map((n) => (
                      <DataProductCard key={n.id} node={n} nodes={nodes} edges={edges} grid inList={myList.has(n.id)} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                    ))}
                  </div>
                </div>
              ) : (
                shelves && (
                  <>
                    <section className="shelf">
                      <div className="shelf-head">
                        <h2 className="shelf-title">Certified Marketplace Picks <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-dim)' }}>Trusted, governed, ready for business teams</span></h2>
                      </div>
                      <div className="shelf-rail">
                        {shelves.certified.map((n) => (
                          <DataProductCard key={n.id} node={n} nodes={nodes} edges={edges} inList={myList.has(n.id)} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                        ))}
                      </div>
                    </section>

                    <section className="shelf">
                      <div className="shelf-head">
                        <h2 className="shelf-title">Because you explored {shelves.anchor.displayName} <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-dim)' }}>Connected by lineage &amp; shared join keys</span></h2>
                      </div>
                      <div className="shelf-rail">
                        {shelves.related.map((n) => (
                          <DataProductCard key={n.id} node={n} nodes={nodes} edges={edges} inList={myList.has(n.id)} bridge={getRelationshipBridge(shelves.anchor.id, n.id, nodes, edges)} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                        ))}
                      </div>
                    </section>

                    <section className="shelf">
                      <div className="shelf-head">
                        <h2 className="shelf-title">Top Impact in Dataflix <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-dim)' }}>Ranked by downstream blast radius, adoption &amp; spend</span></h2>
                      </div>
                      <div className="shelf-rail">
                        {shelves.topImpact.map((n, i) => (
                          <div key={n.id} className="top-item">
                            <span className="top-num">{i + 1}</span>
                            <DataProductCard node={n} nodes={nodes} edges={edges} inList={myList.has(n.id)} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="shelf">
                      <div className="shelf-head">
                        <h2 className="shelf-title">Connected by Join Key: user_id <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-dim)' }}>{shelves.byUserKey.length} Snowflake tables spanning Z1 → Z3</span></h2>
                      </div>
                      <div className="shelf-rail">
                        {shelves.byUserKey.map((n) => (
                          <DataProductCard key={n.id} node={n} nodes={nodes} edges={edges} inList={myList.has(n.id)} bridge={n.columns.some((c) => c.isPk && c.name === 'user_id') ? 'PK · Origin' : 'FK / Join'} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                        ))}
                      </div>
                    </section>

                    <section className="shelf">
                      <div className="shelf-head">
                        <h2 className="shelf-title">Privacy &amp; PII Vaults <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-dim)' }}>Raw identity governance &amp; SHA-256 masked assets</span></h2>
                      </div>
                      <div className="shelf-rail">
                        {shelves.piiVaults.map((n) => (
                          <DataProductCard key={n.id} node={n} nodes={nodes} edges={edges} inList={myList.has(n.id)} bridge={n.columns.some((c) => c.pii === 'HASHED') ? 'SHA-256 Veiled' : 'Restricted PII'} onOpen={openDetail} onTrace={exploreTable} onToggleList={toggleList} />
                        ))}
                      </div>
                    </section>
                  </>
                )
              )}
            </>
          )}
        </main>
      )}

      {!loading && !error && catalog && (view === 'table' || view === 'column') && (
        <LineageCanvas
          mode={view}
          nodes={nodes}
          edges={edges}
          columnEdges={columnEdges}
          selectedNodeId={selectedNodeId}
          selectedCol={selectedCol}
          onSelectNode={setSelectedNodeId}
          onSelectCol={setSelectedCol}
          onOpenDetail={openDetail}
        />
      )}

      {detailNode && (
        <StorySheet
          node={detailNode}
          nodes={nodes}
          edges={edges}
          columnEdges={columnEdges}
          events={catalog?.openLineageEvents || []}
          myList={myList}
          onClose={() => setDetailId(null)}
          onOpenDetail={openDetail}
          onExplore={exploreTable}
          onColumnLineage={exploreCol}
          onRequestAccess={setAccessProductId}
          onToggleList={toggleList}
          onNotify={notify}
        />
      )}

      {accessNode && (
        <RequestAccessModal node={accessNode} onClose={() => setAccessProductId(null)} onCreated={handleAccessCreated} />
      )}

      {searchOpen && (
        <SearchModal
          nodes={nodes}
          onClose={() => setSearchOpen(false)}
          onSelectTable={openDetail}
          onSelectCol={exploreCol}
        />
      )}

      {toast && (
        <div
          className="glass-pill"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 24,
            transform: 'translateX(-50%)',
            zIndex: 60,
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: 99, background: 'var(--ok)' }} />
          {toast}
        </div>
      )}
    </div>
  );
};
