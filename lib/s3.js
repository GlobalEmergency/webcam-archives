import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const getRegion = () => 'eu-west-1';

const s3Client = new S3Client({
    region: getRegion(),
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

export async function uploadToS3(buffer, key, contentType = 'image/jpeg') {
    const bucketName = 'webcam-archives';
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
        return `https://${bucketName}.s3.${region}.amazonaws.com/${key}`;
    } catch (error) {
        console.error('❌ S3 Upload Error details:', {
            code: error.Code || error.name,
            message: error.message,
            region: region,
            bucket: bucketName
        });
        throw error;
    }
}

export async function getSignedS3Url(key, expiresIn = 3600) {
    const command = new GetObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
    });

    return await getSignedUrl(s3Client, command, { expiresIn });
}
