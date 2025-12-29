import { getSignedS3Url } from '../s3.js';

/**
 * Service responsible for handling image URL generation
 * Follows Single Responsibility Principle - only handles URL signing/generation
 */
export class ImageUrlService {
  /**
   * Sign a single snapshot's S3 URL
   * Returns CloudFront URL if configured, otherwise signed S3 URL
   */
  async signSnapshotUrl(snapshot) {
    if (!snapshot) return null;

    const keyToSign = snapshot.s3Key || snapshot.s3Url;
    const signedUrl = await getSignedS3Url(keyToSign);

    return {
      ...snapshot,
      s3Url: signedUrl || snapshot.s3Url,
    };
  }

  /**
   * Sign URLs for multiple snapshots
   */
  async signSnapshotUrls(snapshots) {
    if (!snapshots || !Array.isArray(snapshots)) return [];

    return Promise.all(snapshots.map((snapshot) => this.signSnapshotUrl(snapshot)));
  }

  /**
   * Sign URLs for a webcam with its snapshots
   */
  async signWebcamUrls(webcam) {
    if (!webcam) return null;

    if (!webcam.snapshots || webcam.snapshots.length === 0) {
      return webcam;
    }

    return {
      ...webcam,
      snapshots: await this.signSnapshotUrls(webcam.snapshots),
    };
  }

  /**
   * Sign URLs for multiple webcams with their snapshots
   */
  async signWebcamsUrls(webcams) {
    if (!webcams || !Array.isArray(webcams)) return [];

    return Promise.all(webcams.map((webcam) => this.signWebcamUrls(webcam)));
  }

  /**
   * Sign URLs for a dashboard with nested webcams and snapshots
   */
  async signDashboardUrls(dashboard) {
    if (!dashboard) return null;

    if (!dashboard.webcams || dashboard.webcams.length === 0) {
      return dashboard;
    }

    return {
      ...dashboard,
      webcams: await Promise.all(
        dashboard.webcams.map(async (dashboardWebcam) => ({
          ...dashboardWebcam,
          webcam: await this.signWebcamUrls(dashboardWebcam.webcam),
        }))
      ),
    };
  }

  /**
   * Sign URLs for multiple dashboards
   */
  async signDashboardsUrls(dashboards) {
    if (!dashboards || !Array.isArray(dashboards)) return [];

    return Promise.all(dashboards.map((dashboard) => this.signDashboardUrls(dashboard)));
  }
}

// Export singleton instance
export const imageUrlService = new ImageUrlService();
