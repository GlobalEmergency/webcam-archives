export interface IWebcamFetcher {
  fetchImage(url: string): Promise<Buffer>;
}

export class WebcamFetcher implements IWebcamFetcher {
  async fetchImage(url: string): Promise<Buffer> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image from ${url}: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
}

export const webcamFetcher = new WebcamFetcher();
