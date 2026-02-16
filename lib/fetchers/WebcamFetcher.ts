export interface IWebcamFetcher {
  fetchImage(url: string): Promise<Buffer>;
}

const FETCH_TIMEOUT_MS = 15_000; // 15 seconds per webcam

export class WebcamFetcher implements IWebcamFetcher {
  async fetchImage(url: string): Promise<Buffer> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; WebcamArchives/1.0)',
        },
      });
      if (!response.ok) {
        throw new Error(
          `Failed to fetch image from ${url}: ${response.status} ${response.statusText}`
        );
      }
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Timeout fetching image from ${url} after ${FETCH_TIMEOUT_MS}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const webcamFetcher = new WebcamFetcher();
