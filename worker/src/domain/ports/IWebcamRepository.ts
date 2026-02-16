import { Webcam } from '../Webcam.js';
import { SnapshotData } from '../Snapshot.js';

export interface WebcamWithLastCapture extends Webcam {
  readonly lastCapturedAt: Date | null;
}

export interface IWebcamRepository {
  findActiveBatch(cursor: string | null, batchSize: number): Promise<WebcamWithLastCapture[]>;
  findLatestHash(webcamId: string): Promise<string | null>;
  saveSnapshot(data: SnapshotData): Promise<void>;
}
