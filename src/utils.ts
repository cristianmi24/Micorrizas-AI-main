 /**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PredictionRequest, PredictionResult, SoilSampleUpload } from './types';

// simulatePrediction REMOVED to eliminate logic duplication.
// All predictive computation (RF + genera heuristic) now lives exclusively in the Python backend (hfma_predictor.py).
// Frontend only sends raw inputs; backend returns the complete result.
// This is a major architecture improvement for consistency and maintainability.

export async function apiFetch(url: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) window.dispatchEvent(new Event('session-expired'));
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || 'No se pudo completar la solicitud.');
  }
  return res;
}

export async function fetchPredictions(offset = 0, ownerId?: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ offset: String(offset) });
  if (ownerId !== undefined) query.set('ownerId', String(ownerId));
  const res = await apiFetch(`/api/predictions?${query}`, { signal });
  const predictions: PredictionResult[] = await res.json();
  return { predictions, hasMore: res.headers.get('X-Has-More') === 'true' };
}

export async function fetchBatches(signal?: AbortSignal): Promise<SoilSampleUpload[]> {
  const res = await apiFetch('/api/batches', { signal });
  return res.json();
}

export function formatDateToShort(isoDate: string): string {
  if (!isoDate) return new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' });
  const d = new Date(isoDate);
  return d.toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' });
}
