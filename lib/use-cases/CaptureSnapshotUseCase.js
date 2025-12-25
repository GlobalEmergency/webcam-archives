import crypto from 'crypto';

export class CaptureSnapshotUseCase {
    constructor(webcamRepository, imageStorage, imageProcessor, webcamFetcher) {
        this.webcamRepository = webcamRepository;
        this.imageStorage = imageStorage;
        this.imageProcessor = imageProcessor;
        this.webcamFetcher = webcamFetcher;
    }

    async execute(webcamId) {
        const webcam = await this.webcamRepository.findById(webcamId);
        if (!webcam) {
            throw new Error(`Webcam ${webcamId} not found`);
        }

        console.log(`📸 Capturing snapshot for webcam: ${webcam.name} (${webcam.id})`);

        // 1. Fetch
        const imageBuffer = await this.webcamFetcher.fetchImage(webcam.url);

        // 2. Process
        const metadata = await this.imageProcessor.getMetadata(imageBuffer);
        const detectedDatetime = await this.imageProcessor.detectDateTime(imageBuffer);

        // 2.1 Calculate Hash
        const imageHash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

        // 2.2 Check for duplicates
        const lastSnapshot = await this.webcamRepository.findLatestSnapshot(webcam.id);
        if (lastSnapshot && lastSnapshot.imageHash === imageHash) {
            console.log(`Snapshot for webcam ${webcam.name} is a duplicate. Skipping.`);
            return null; // Or indicate duplicate in some way
        }

        // 3. Store
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const s3Key = `webcams/${webcam.id}/${timestamp}.jpg`;
        const s3Url = await this.imageStorage.upload(imageBuffer, s3Key, 'image/jpeg');

        // 4. Save to DB
        return await this.webcamRepository.saveSnapshot({
            webcamId: webcam.id,
            s3Key,
            s3Url,
            detectedDatetime,
            fileSize: metadata.size,
            width: metadata.width,
            height: metadata.height,
            imageHash,
        });
    }
}
