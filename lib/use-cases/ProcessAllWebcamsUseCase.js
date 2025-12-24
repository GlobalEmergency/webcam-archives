export class ProcessAllWebcamsUseCase {
    constructor(webcamRepository, captureSnapshotUseCase) {
        this.webcamRepository = webcamRepository;
        this.captureSnapshotUseCase = captureSnapshotUseCase;
    }

    async execute() {
        const webcams = await this.webcamRepository.findAllActive();
        console.log(`🔄 Starting batch processing for ${webcams.length} webcams`);

        const results = {
            success: 0,
            failed: 0,
            errors: [],
        };

        // We use Promise.allSettled to ensure one failure doesn't stop the whole process
        const tasks = webcams.map(async (webcam) => {
            try {
                await this.captureSnapshotUseCase.execute(webcam.id);
                results.success++;
            } catch (error) {
                console.error(`❌ Error processing webcam ${webcam.id}:`, error.message);
                results.failed++;
                results.errors.push({ id: webcam.id, error: error.message });
            }
        });

        await Promise.allSettled(tasks);

        console.log(`✅ Batch processing completed. Success: ${results.success}, Failed: ${results.failed}`);
        return results;
    }
}
