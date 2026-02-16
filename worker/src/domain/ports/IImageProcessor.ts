export interface CompressedImage {
  readonly data: Buffer;
  readonly width: number;
  readonly height: number;
}

export interface IImageProcessor {
  compress(buffer: Buffer): Promise<CompressedImage>;
  computeHash(buffer: Buffer): string;
}
