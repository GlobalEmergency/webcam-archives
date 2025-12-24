import { uploadToS3 } from '../s3.js';

export class ImageStorage {
    async upload(buffer, key, contentType) {
        return uploadToS3(buffer, key, contentType);
    }
}
