import { detectDateTimeInImage, getImageMetadata, compressImage } from '../imageProcessor.js';

export class ImageProcessor {
    async getMetadata(buffer) {
        return getImageMetadata(buffer);
    }

    async detectDateTime(buffer) {
        return detectDateTimeInImage(buffer);
    }

    async compress(buffer, options) {
        return compressImage(buffer, options);
    }
}
