import React, { useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import { AccessRequestRecord, DataProductNode } from '../types/catalog';
import { submitAccessRequest } from '../lib/api';

interface Props {
  node: DataProductNode;
  onClose: () => void;
  onCreated: (rec: AccessRequestRecord) => void;
}

export const RequestAccessModal: React.FC<Props> = ({ node, onClose, onCreated }) => {
  const [requester, setRequester] = useState('maya.chen@company.internal');
  const [roleName, setRoleName] = useState('DATA_ANALYST_ROLE');
  const [justification, setJustification] = useState('Weekly executive retention dashboard and cohort modeling in Snowsight.');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AccessRequestRecord | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const rec = await submitAccessRequest({ productId: node.id, requester, roleName, justification });
      setResult(rec);
      onCreated(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-sheet" style={{ width: 520 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={16} color="var(--brand)" />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Request Marketplace Access</h3>
          </div>
          <button className="df-btn" style={{ padding: 6 }} onClick={onClose}><X size={15} /></button>
        </div>

        <div style={{ padding: 20 }}>
          {result ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ok)', fontWeight: 700, fontSize: 14 }}>
                <CheckCircle2 size={18} /> Request {result.requestId} Submitted
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-muted)' }}>
                Sent to data steward <strong>{node.stewardEmail}</strong>. Approvers can execute the Snowsight grant below:
              </p>
              <pre className="sql-pre">{result.grantSql}</pre>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="df-btn cta" style={{ padding: '8px 18px', fontSize: 12.5 }} onClick={onClose}>Done</button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{node.displayName}</div>
                <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11, color: 'var(--ink-dim)', marginTop: 2 }}>{node.fullName}</div>
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-muted)' }}>
                Requester Email
                <input value={requester} onChange={(e) => setRequester(e.target.value)} required style={{ padding: '8px 11px', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-muted)' }}>
                Target Snowflake Role
                <input value={roleName} onChange={(e) => setRoleName(e.target.value)} required style={{ padding: '8px 11px', borderRadius: 8, fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 12, background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-muted)' }}>
                Business Justification
                <textarea rows={3} value={justification} onChange={(e) => setJustification(e.target.value)} required style={{ padding: '8px 11px', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', resize: 'none' }} />
              </label>
              {error && <div style={{ color: 'var(--brand)', fontSize: 12 }}>{error}</div>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="df-btn" onClick={onClose}>Cancel</button>
                <button type="submit" className="df-btn brand" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit Access Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
