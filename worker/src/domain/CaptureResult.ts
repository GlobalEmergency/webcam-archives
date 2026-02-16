export type CaptureStatus = 'captured' | 'duplicate' | 'error';

export interface CaptureResult {
  readonly webcamId: string;
  readonly webcamName: string;
  readonly status: CaptureStatus;
  readonly error?: string;
  readonly s3Key?: string;
  readonly fileSize?: number;
}
