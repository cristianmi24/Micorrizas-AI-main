 /**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PredictionRequest, PredictionResult, SoilSampleUpload } from './types';

// simulatePrediction REMOVED to eliminate logic duplication.
// All predictive computation (RF + genera heuristic) now lives exclusively in the Python backend (hfma_predictor.py).
// Frontend only sends raw inputs; backend returns the complete result.
// This is a major architecture improvement for consistency and maintainability.

export async function fetchPredictions(): Promise<PredictionResult[]> {
  const res = await fetch('/api/predictions');
  if (!res.ok) throw new Error('Failed to fetch predictions');
  return res.json();
}

export async function fetchBatches(): Promise<SoilSampleUpload[]> {
  const res = await fetch('/api/batches');
  if (!res.ok) throw new Error('Failed to fetch batches');
  return res.json();
}

export function formatDateToShort(isoDate: string): string {
  if (!isoDate) return new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' });
  const d = new Date(isoDate);
  return d.toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' });
}
