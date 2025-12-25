import { Snapshot } from './webcam';

export interface ApiError {
  error: string;
  details?: unknown;
}

export interface AddWebcamRequest {
  name: string;
  url: string;
  refreshRate?: number;
}

export interface HistoryResponse {
  snapshots: Snapshot[];
  total: number;
  limit: number;
  offset: number;
}

export interface CaptureResponse {
  success: boolean;
  snapshot?: Snapshot;
  message?: string;
}
