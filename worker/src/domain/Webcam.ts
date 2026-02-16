export interface Webcam {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly refreshRate: number;
  readonly ocrEnabled: boolean;
  readonly timezone: string;
}
