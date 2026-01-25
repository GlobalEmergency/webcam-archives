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
