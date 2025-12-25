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

            // Extract datetime patterns (DD/MM/YYYY HH:MM, etc.)
            const datetimePattern = /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}[\s,]+\d{1,2}:\d{2}(?::\d{2})?)/;
            const match = detectedText.match(datetimePattern);

            return match ? match[1] : detectedText.substring(0, 50);
        }
    } catch (error) {
        console.error('Error detecting datetime:', error);
    }

    return null;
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
