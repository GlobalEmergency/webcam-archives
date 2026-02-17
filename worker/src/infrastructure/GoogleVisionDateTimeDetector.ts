import { fromZonedTime } from 'date-fns-tz';
import tracer from 'dd-trace';
import { IDateTimeDetector } from '../domain/ports/IDateTimeDetector.js';
import { logger } from './logger.js';

export class GoogleVisionDateTimeDetector implements IDateTimeDetector {
  constructor(private readonly apiKey: string) {}

  async detect(imageBuffer: Buffer, timezone: string): Promise<string | null> {
    return tracer.trace(
      'webcam.ocr_detect',
      {
        resource: 'google-vision',
        type: 'worker',
        tags: { 'ocr.timezone': timezone },
      },
      async (span) => {
        try {
          const base64Image = imageBuffer.toString('base64');

          const response = await fetch(
            `https://vision.googleapis.com/v1/images:annotate?key=${this.apiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                requests: [
                  {
                    image: { content: base64Image },
                    features: [{ type: 'TEXT_DETECTION', maxResults: 10 }],
                  },
                ],
              }),
            }
          );

          const data: {
            error?: Record<string, unknown>;
            responses?: { textAnnotations?: { description?: string }[] }[];
          } = await response.json();

          if (data.error) {
            logger.error('Vision API error', { error: data.error });
            span?.setTag('ocr.status', 'api_error');
            return null;
          }

          const detectedText = data.responses?.[0]?.textAnnotations?.[0]?.description || '';
          const result = parseDateFromText(detectedText, timezone);

          span?.setTag('ocr.status', result ? 'detected' : 'no_match');
          span?.setTag('ocr.text_length', detectedText.length);

          return result;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          logger.error('Error detecting datetime', { error: message });
          span?.setTag('ocr.status', 'exception');
          return null;
        }
      }
    );
  }
}

export function parseDateFromText(text: string, timezone: string = 'UTC'): string | null {
  if (!text) return null;

  const isoDateRegex = /(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/;
  const euDateRegex = /(\d{1,2})[/\-.](\d{1,2})[/\-.,\s]+(\d{2,4})/;
  const timeRegex = /(\d{1,2}):(\d{2})(?::(\d{2}))?/;

  let datePart: { y: number; m: number; d: number } | null = null;
  const timePart = { h: 0, m: 0, s: 0 };

  const isoMatch = text.match(isoDateRegex);
  const euMatch = text.match(euDateRegex);

  if (isoMatch) {
    datePart = {
      y: parseInt(isoMatch[1]),
      m: parseInt(isoMatch[2]) - 1,
      d: parseInt(isoMatch[3]),
    };
  } else if (euMatch) {
    let y = parseInt(euMatch[3]);
    if (y < 100) y += 2000;
    datePart = {
      d: parseInt(euMatch[1]),
      m: parseInt(euMatch[2]) - 1,
      y,
    };
  }

  if (!datePart) return null;

  const timeMatch = text.match(timeRegex);
  if (timeMatch) {
    timePart.h = parseInt(timeMatch[1]);
    timePart.m = parseInt(timeMatch[2]);
    timePart.s = timeMatch[3] ? parseInt(timeMatch[3]) : 0;
  }

  const pad = (n: number) => n.toString().padStart(2, '0');
  const dateTimeString = `${datePart.y}-${pad(datePart.m + 1)}-${pad(datePart.d)}T${pad(timePart.h)}:${pad(timePart.m)}:${pad(timePart.s)}`;

  try {
    const zonedDate = fromZonedTime(dateTimeString, timezone);
    if (isNaN(zonedDate.getTime())) return null;
    return zonedDate.toISOString();
  } catch {
    return null;
  }
}
