export interface IImageStorage {
  upload(buffer: Buffer, key: string): Promise<string>;
}
