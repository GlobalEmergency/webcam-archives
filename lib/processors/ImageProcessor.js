import { detectDateTimeInImage, getImageMetadata } from '../imageProcessor.js';

export class ImageProcessor {
    async getMetadata(buffer) {
        return getImageMetadata(buffer);
    }

    async detectDateTime(buffer) {
        return detectDateTimeInImage(buffer);
    }
}
