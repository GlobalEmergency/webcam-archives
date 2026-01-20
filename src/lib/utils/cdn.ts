/**
 * Utility functions for CDN URL transformation
 */

/**
 * Converts an S3 URL to a CloudFront URL if CloudFront is configured
 * @param s3Url - The original S3 URL
 * @returns The CloudFront URL if configured, otherwise the original S3 URL
 */
export function getImageUrl(s3Url: string): string {
    const cloudfrontDomain = process.env.CLOUDFRONT_DISTRIBUTION_DOMAIN;

    if (!cloudfrontDomain || !s3Url) {
        return s3Url;
    }

    try {
        const url = new URL(s3Url);

        // Check if it's an S3 URL
        if (url.hostname.includes('s3') || url.hostname.includes('amazonaws.com')) {
            // Extract the path (key) from the S3 URL
            const path = url.pathname;

            // Return CloudFront URL
            return `https://${cloudfrontDomain}${path}`;
        }

        return s3Url;
    } catch (error) {
        // If URL parsing fails, return original URL
        console.error('Error parsing S3 URL:', error);
        return s3Url;
    }
}

/**
 * Transform snapshot objects to use CloudFront URLs
 */
export function transformSnapshotUrls<T extends { s3Url: string }>(snapshot: T): T {
    return {
        ...snapshot,
        s3Url: getImageUrl(snapshot.s3Url),
    };
}

/**
 * Transform an array of snapshots to use CloudFront URLs
 */
export function transformSnapshotsArray<T extends { s3Url: string }>(snapshots: T[]): T[] {
    return snapshots.map(transformSnapshotUrls);
}
