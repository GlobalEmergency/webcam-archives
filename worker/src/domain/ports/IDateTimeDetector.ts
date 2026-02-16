export interface IDateTimeDetector {
  detect(imageBuffer: Buffer, timezone: string): Promise<string | null>;
}
