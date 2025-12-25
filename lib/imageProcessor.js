import sharp from 'sharp';

/**
 * Detects date/time text in an image using Google Cloud Vision API
 * @param {Buffer} imageBuffer - Image buffer
 * @returns {Promise<string|null>} - Detected datetime string or null
 */
export async function detectDateTimeInImage(imageBuffer) {
    const apiKey = process.env.GOOGLE_CLOUD_API_KEY;

    if (!apiKey) {
        console.warn('Google Cloud API key not configured, skipping OCR');
        return null;
    }

    try {
        // Convert image to base64
        const base64Image = imageBuffer.toString('base64');

        // Call Google Cloud Vision API
        const response = await fetch(
            `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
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

        const data = await response.json();


        if (data.error) {
            console.error('Google Cloud Vision API Error:', JSON.stringify(data.error, null, 2));
            return null;
        }

        if (data.responses && data.responses[0].textAnnotations) {
            const detectedText = data.responses[0].textAnnotations[0]?.description || '';
            const parsedDate = parseDateFromText(detectedText);

            if (parsedDate) {
                return parsedDate.toISOString();
            }

            // Fallback: If strict parsing fails, return null
            return null;
        }
    } catch (error) {
        console.error('Error detecting datetime:', error);
    }

    return null;
}

/**
 * Tries to parse a date from a string handling multiple formats.
 * @param {string} text 
 * @returns {Date|null}
 */
export function parseDateFromText(text) {
    if (!text) return null;

    // Common patterns
    // 1. ISO-ish: YYYY-MM-DD
    // 2. EU: DD/MM/YYYY, DD-MM-YYYY, DD/MM/ YY, DD/MM, YYYY

    // Regex for YYYY-MM-DD or YYYY/MM/DD
    const isoDateRegex = /(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/;

    // Regex for EU format: DD followed by separator, MM followed by separator (possibly loose), YYYY (or YY)
    // We allow the second separator to include commas and spaces
    const euDateRegex = /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.,\s]+(\d{2,4})/;

    // Regex for time HH:MM(:SS)
    const timeRegex = /(\d{1,2}):(\d{2})(?::(\d{2}))?/;

    let datePart = null;
    let timePart = { h: 0, m: 0, s: 0 };

    // Find date
    const isoMatch = text.match(isoDateRegex);
    const euMatch = text.match(euDateRegex);

    if (isoMatch) {
        // YYYY-MM-DD
        datePart = {
            y: parseInt(isoMatch[1]),
            m: parseInt(isoMatch[2]) - 1, // Month is 0-indexed
            d: parseInt(isoMatch[3])
        };
    } else if (euMatch) {
        // DD-MM-YYYY (or similar)
        let y = parseInt(euMatch[3]);
        // Handle 2-digit year (assume 20xx)
        if (y < 100) {
            y += 2000;
        }

        datePart = {
            d: parseInt(euMatch[1]),
            m: parseInt(euMatch[2]) - 1,
            y: y
        };
    }

    if (!datePart) return null;

    // Find time (optional, look near the date or anywhere in text)
    const timeMatch = text.match(timeRegex);
    if (timeMatch) {
        timePart.h = parseInt(timeMatch[1]);
        timePart.m = parseInt(timeMatch[2]);
        timePart.s = timeMatch[3] ? parseInt(timeMatch[3]) : 0;
    }

    // Construct Date object
    const dateObj = new Date(Date.UTC(datePart.y, datePart.m, datePart.d, timePart.h, timePart.m, timePart.s));

    // Basic validity check
    if (isNaN(dateObj.getTime())) return null;

    return dateObj;
}

/**
 * Get image metadata
 * @param {Buffer} imageBuffer
 * @returns {Promise<{width: number, height: number, size: number}>}
 */
export async function getImageMetadata(imageBuffer) {
    const metadata = await sharp(imageBuffer).metadata();
    return {
        width: metadata.width,
        height: metadata.height,
        size: imageBuffer.length,
    };
}

/**
 * Compress image for optimal storage
 * @param {Buffer} imageBuffer - Original image buffer
 * @param {Object} options - Compression options
 * @param {number} options.maxWidth - Maximum width (default: 2048)
 * @param {number} options.maxHeight - Maximum height (default: 2048)
 * @param {number} options.quality - JPEG quality 1-100 (default: 85)
 * @returns {Promise<Buffer>} - Compressed image buffer
 */
export async function compressImage(imageBuffer, options = {}) {
    const {
        maxWidth = 2048,
        maxHeight = 2048,
        quality = 85,
    } = options;

    try {
        const image = sharp(imageBuffer);
        const metadata = await image.metadata();

        // Only resize if image is larger than max dimensions
        const needsResize = metadata.width > maxWidth || metadata.height > maxHeight;

        let pipeline = image;

        if (needsResize) {
            pipeline = pipeline.resize(maxWidth, maxHeight, {
                fit: 'inside',
                withoutEnlargement: true,
            });
        }

        // Compress to JPEG format
        // Note: For webcam snapshots, JPEG is typically more efficient than WebP for photos
        pipeline = pipeline.jpeg({
            quality,
            progressive: true,
            mozjpeg: true,
        });

        return await pipeline.toBuffer();
    } catch (error) {
        console.error('Error compressing image:', error);
        // Return original buffer if compression fails
        return imageBuffer;
    }
}
