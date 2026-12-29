import { AccessRequestRecord, CatalogResponse } from '../types/catalog';

export async function fetchCatalog(refresh = false): Promise<CatalogResponse> {
  const resp = await fetch(`/api/catalog${refresh ? '?refresh=true' : ''}`);
  if (!resp.ok) {
    throw new Error(`Catalog API returned HTTP ${resp.status}`);
  }
  return resp.json();
}

export async function submitAccessRequest(payload: {
  productId: string;
  requester: string;
  roleName: string;
  justification: string;
}): Promise<AccessRequestRecord> {
  const resp = await fetch('/api/access-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(`Access request failed: HTTP ${resp.status}`);
  }
  return resp.json();
}
