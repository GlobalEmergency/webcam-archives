export interface SnapshotData {
  readonly webcamId: string;
  readonly s3Key: string;
  readonly s3Url: string;
  readonly detectedDatetime: string;
  readonly fileSize: number;
  readonly width: number;
  readonly height: number;
  readonly imageHash: string;
}
