/**
 * Google Analytics utility functions for tracking user interactions
 * GA4 Measurement ID: G-QLPQ020F6L
 */

// Extend Window interface to include gtag
declare global {
  interface Window {
    gtag?: (command: string, targetId: string | Date, config?: Record<string, any>) => void;
    dataLayer?: any[];
  }
}

// Event parameter types
export interface WebcamViewParams {
  webcam_id: string;
  webcam_name: string;
  snapshot_timestamp: string;
  snapshot_position: number;
  total_snapshots: number;
}

export interface SnapshotNavigateParams {
  direction: 'next' | 'previous';
  webcam_id: string;
  webcam_name: string;
  snapshot_timestamp: string;
  new_position: number;
  total_snapshots: number;
}

export interface WebcamSwitchParams {
  direction: 'next' | 'previous';
  from_webcam_id: string;
  to_webcam_id: string;
  to_webcam_name: string;
}

export interface ZoomChangeParams {
  action: 'zoom_in' | 'zoom_out' | 'zoom_reset';
  webcam_id: string;
  webcam_name: string;
  new_zoom_level: number;
}

export interface PanInteractionParams {
  webcam_id: string;
  webcam_name: string;
  zoom_level: number;
}

export interface DashboardViewParams {
  dashboard_id: string;
  dashboard_slug: string;
  dashboard_title: string;
  webcam_count: number;
}

export interface WebcamCardClickParams {
  webcam_id: string;
  webcam_name: string;
  source: 'dashboard' | 'grid' | 'homepage';
}

export interface WebcamCaptureParams {
  webcam_id: string;
  webcam_name: string;
}

export interface WebcamDeleteParams {
  webcam_id: string;
  webcam_name: string;
}

export interface NavigationParams {
  from_page: string;
  to_page: string;
  button_label?: string;
}

export interface KeyboardNavigationParams {
  key: string;
  action: string;
  webcam_id: string;
  webcam_name: string;
}

export interface SponsorClickParams {
  webcam_id: string;
  webcam_name: string;
  sponsor_name: string;
  sponsor_url: string;
}

/**
 * Send a custom event to Google Analytics
 */
export const trackEvent = (eventName: string, params?: Record<string, any>): void => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', eventName, params);
    console.log(`[GA Event] ${eventName}`, params);
  }
};

/**
 * Track page views
 */
export const trackPageView = (url: string): void => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('config', 'G-QLPQ020F6L', {
      page_path: url,
    });
    console.log(`[GA PageView] ${url}`);
  }
};

/**
 * Track when a webcam viewer is opened
 */
export const trackWebcamView = (params: WebcamViewParams): void => {
  trackEvent('webcam_view', params);
};

/**
 * Track snapshot navigation (next/previous frame)
 */
export const trackSnapshotNavigate = (params: SnapshotNavigateParams): void => {
  trackEvent('snapshot_navigate', params);
};

/**
 * Track switching between webcams in viewer
 */
export const trackWebcamSwitch = (params: WebcamSwitchParams): void => {
  trackEvent('webcam_switch', params);
};

/**
 * Track zoom interactions
 */
export const trackZoomChange = (params: ZoomChangeParams): void => {
  trackEvent('zoom_change', params);
};

/**
 * Track pan/drag interactions on zoomed images
 */
export const trackPanInteraction = (params: PanInteractionParams): void => {
  trackEvent('pan_interaction', params);
};

/**
 * Track dashboard views
 */
export const trackDashboardView = (params: DashboardViewParams): void => {
  trackEvent('dashboard_view', params);
};

/**
 * Track webcam card clicks
 */
export const trackWebcamCardClick = (params: WebcamCardClickParams): void => {
  trackEvent('webcam_card_click', params);
};

/**
 * Track manual webcam captures (admin action)
 */
export const trackWebcamCapture = (params: WebcamCaptureParams): void => {
  trackEvent('webcam_capture', params);
};

/**
 * Track webcam deletions (admin action)
 */
export const trackWebcamDelete = (params: WebcamDeleteParams): void => {
  trackEvent('webcam_delete', params);
};

/**
 * Track navigation between pages
 */
export const trackNavigation = (params: NavigationParams): void => {
  trackEvent('navigation', params);
};

/**
 * Track keyboard navigation
 */
export const trackKeyboardNavigation = (params: KeyboardNavigationParams): void => {
  trackEvent('keyboard_navigation', params);
};

/**
 * Track touch gestures (mobile)
 */
export const trackTouchGesture = (
  gesture: 'swipe_left' | 'swipe_right' | 'pinch_zoom',
  webcamId: string,
  webcamName: string
): void => {
  trackEvent('touch_gesture', {
    gesture,
    webcam_id: webcamId,
    webcam_name: webcamName,
  });
};

/**
 * Track sponsor/attribution link clicks
 */
export const trackSponsorClick = (params: SponsorClickParams): void => {
  trackEvent('sponsor_click', params);
};
