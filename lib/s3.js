import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const getRegion = () => process.env.AWS_REGION || 'eu-west-1';

const s3Client = new S3Client({
  region: getRegion(),
  credentials: {
    accessKeyId: (process.env.AWS_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: (process.env.AWS_SECRET_ACCESS_KEY || '').trim(),
  },
});

export async function uploadToS3(buffer, key, contentType = 'image/jpeg') {
  const bucketName = process.env.S3_BUCKET_NAME || 'webcam-archives';
  const region = getRegion();

  console.log(`🚀 FORCED S3: bucket=${bucketName}, region=${region}, key=${key}`);

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });

  try {
    await s3Client.send(command);
    // We still return the direct URL as the DB record,
    // but we will generate signed URLs for display.
    return `https://${bucketName}.s3.${region}.amazonaws.com/${key}`;
  } catch (error) {
    console.error('❌ S3 Upload Error details:', {
      code: error.Code || error.name,
      message: error.message,
      region: region,
      bucket: bucketName,
    });
    throw error;
  }
}

export async function getSignedS3Url(key, expiresIn = 3600) {
  if (!key) return null;

  // If the key is a full URL, extract the key
  // This handles cases where we stored the full URL in the DB
  let actualKey = key;
  if (key.startsWith('http')) {
    try {
      const url = new URL(key);
      // S3 URL format: https://[bucket].s3.[region].amazonaws.com/[key]
      // pathname will be /[key]
      actualKey = url.pathname.substring(1); // remove leading slash
    } catch (e) {
      console.warn('Failed to parse S3 URL for signing:', key);
      return key; // return original if parsing fails
    }
  }

  // If CloudFront distribution is configured, use CloudFront URL instead of S3
  // CloudFront provides better caching and global distribution
  const cloudFrontDomain = process.env.CLOUDFRONT_DISTRIBUTION_DOMAIN;
  if (cloudFrontDomain) {
    // Return CloudFront URL (assumes CloudFront is configured with OAI/OAC)
    // Format: https://[distribution-domain]/[key]
    const cleanDomain = cloudFrontDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${cleanDomain}/${actualKey}`;
  }

  // Fallback to S3 signed URLs if CloudFront is not configured
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME || 'webcam-archives',
    Key: actualKey,
  });

  try {
    return await getSignedUrl(s3Client, command, { expiresIn });
  } catch (error) {
    console.error('Error signing S3 URL:', error);
    return null;
  }
}
