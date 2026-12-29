import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { DataProductNode } from '../types/catalog';

interface Props {
  nodes: DataProductNode[];
  onClose: () => void;
  onSelectTable: (id: string) => void;
  onSelectCol: (table: string, col: string) => void;
}

export const SearchModal: React.FC<Props> = ({ nodes, onClose, onSelectTable, onSelectCol }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const q = query.trim().toLowerCase();
  const hits: Array<{ kind: 't' | 'c'; table: string; col?: string; title: string; sub: string; tag: string }> = [];
  for (const n of nodes) {
    const hay = `${n.id} ${n.displayName} ${n.fullName} ${n.universe} ${n.glossaryTerms.join(' ')} ${n.desc}`.toLowerCase();
    if (!q || hay.includes(q)) {
      hits.push({ kind: 't', table: n.id, title: n.displayName, sub: `${n.universe} · ${n.fullName}`, tag: n.certification });
    }
    for (const c of n.columns) {
      if (q && (c.name.includes(q) || (q === 'pii' && c.pii))) {
        hits.push({ kind: 'c', table: n.id, col: c.name, title: `${n.id}.${c.name}`, sub: `${c.type}${c.pii ? ` · ${c.pii}` : ''}`, tag: 'COL' });
      }
    }
  }

  return (
    <div className="modal-backdrop center" style={{ alignItems: 'flex-start', paddingTop: '11vh' }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-sheet" style={{ width: 640 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <Search size={16} color="var(--brand)" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search data products, Snowflake tables, columns, glossary terms, or 'pii'..."
            style={{ width: '100%', background: 'transparent', border: 0, outline: 'none', color: 'var(--ink)', fontSize: 14 }}
          />
          <kbd style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 10, padding: '2px 6px', borderRadius: 4, background: 'var(--surface-hover)', color: 'var(--ink-dim)', border: '1px solid var(--border)' }}>ESC</kbd>
        </div>
        <div className="studio-scroll" style={{ maxHeight: 400, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {hits.slice(0, 24).map((h, i) => (
            <button
              key={i}
              onClick={() => {
                onClose();
                if (h.kind === 'c' && h.col) onSelectCol(h.table, h.col);
                else onSelectTable(h.table);
              }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, border: 0, background: 'transparent', color: 'var(--ink)', cursor: 'pointer', textAlign: 'left' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{h.title}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-dim)', fontFamily: 'ui-monospace,Menlo,monospace' }}>{h.sub}</div>
              </div>
              <span className="meta-tag">{h.tag}</span>
            </button>
          ))}
          {hits.length === 0 && <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--ink-dim)' }}>No matching datasets or columns.</div>}
        </div>
      </div>
    </div>
  );
};
