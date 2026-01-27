// Domain types following SOLID principles - Single Responsibility
export interface Webcam {
  id: string;
  name: string;
  url: string;
  refreshRate: number;
  active: boolean;
  sponsorName?: string | null;
  sponsorUrl?: string | null;
  timezone?: string;
  ocrEnabled?: boolean;
  createdAt: Date | string;
  snapshots?: Snapshot[];
}

export interface Snapshot {
  id: string;
  webcamId: string;
  s3Key: string;
  s3Url: string;
  capturedAt: Date | string;
  detectedDatetime?: string | null;
  width?: number | null;
  height?: number | null;
  fileSize?: number | null;
  imageHash: string;
}

export interface WebcamWithLatestSnapshot extends Webcam {
  snapshots: [Snapshot] | [];
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

// Geographic types for map clustering
export interface WebcamCoordinates {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  active: boolean;
  thumbnailUrl?: string;
  capturedAt?: string;
}

export interface ClusterPoint {
  type: 'cluster';
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  expansionZoom?: number;
}

export interface WebcamPoint {
  type: 'webcam';
  id: string;
  latitude: number;
  longitude: number;
  webcam: WebcamCoordinates;
}

export type MapPoint = ClusterPoint | WebcamPoint;

export interface GeoBounds {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}
