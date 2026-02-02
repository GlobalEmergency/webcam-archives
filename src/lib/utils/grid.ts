// Define LayoutItem type locally as @types/react-grid-layout is outdated for v2
export interface LayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
}

export interface DashboardWebcam {
  webcamId: string;
  position: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
}

export interface GridConfig {
  columns: number;
  rowHeight: number;
  compactType: 'vertical' | 'horizontal' | null;
  margin: [number, number];
  containerPadding: [number, number];
}

export const DEFAULT_GRID_CONFIG: GridConfig = {
  columns: 4,
  rowHeight: 100, // Will be calculated dynamically for square cells
  compactType: 'vertical',
  margin: [12, 12],
  containerPadding: [0, 0],
};

/**
 * Calculate optimal row height for square (1:1) cells based on container width
 * @param containerWidth - Width of the grid container in pixels
 * @returns Row height that makes 1x1 cells square
 */
export function calculateRowHeight(containerWidth: number): number {
  const { columns, margin } = DEFAULT_GRID_CONFIG;
  // Total margin space: (columns - 1) gaps
  const totalMarginWidth = (columns - 1) * margin[0];
  const availableWidth = containerWidth - totalMarginWidth;
  const columnWidth = availableWidth / columns;
  // Square cells: height = width
  return Math.round(columnWidth);
}

/**
 * Convert DashboardWebcam array to react-grid-layout Layout array
 * No max constraints - user can freely resize to any proportion
 */
export function toGridLayout(webcams: DashboardWebcam[]): LayoutItem[] {
  return webcams.map((w) => ({
    i: w.webcamId,
    x: w.gridX,
    y: w.gridY,
    w: w.gridW,
    h: w.gridH,
    minW: 1,
    minH: 1,
    // No maxW/maxH - allow free resizing up to grid columns
  }));
}

/**
 * Convert react-grid-layout Layout array back to DashboardWebcam array
 */
export function fromGridLayout(
  layout: LayoutItem[],
  _existingWebcams: DashboardWebcam[]
): DashboardWebcam[] {
  return layout.map((item, index) => {
    return {
      webcamId: item.i,
      position: index,
      gridX: item.x,
      gridY: item.y,
      gridW: item.w,
      gridH: item.h,
    };
  });
}

/**
 * Calculate the next available position for a new webcam
 * Places items in a row-first manner, moving to next row when full
 */
export function getNextAvailablePosition(
  layout: LayoutItem[],
  _cols: number = DEFAULT_GRID_CONFIG.columns
): { x: number; y: number } {
  if (layout.length === 0) {
    return { x: 0, y: 0 };
  }

  // Find the maximum Y + H to place new item at the bottom
  // react-grid-layout's vertical compaction will optimize
  const maxY = Math.max(...layout.map((l) => l.y + l.h));
  return { x: 0, y: maxY };
}

/**
 * Calculate optimal grid size based on image aspect ratio
 * Returns { w, h } that best fits the image within grid constraints
 *
 * Priority: Show complete image (letterboxing/pillarboxing) over cropping
 * Grid cells are square (1:1), so we pick the smallest grid that contains the image
 *
 * - 16:9 landscape (1.78) → 2x1 (fits with small top/bottom bars)
 * - 4:3 landscape (1.33) → 2x1 (fits with side bars, shows complete image)
 * - 1:1 square → 1x1
 * - 3:4 portrait (0.75) → 1x2 (fits with side bars)
 * - 9:16 portrait (0.56) → 1x2 (fits with small side bars)
 */
export function calculateOptimalGridSize(
  imageWidth: number,
  imageHeight: number
): { w: number; h: number } {
  if (!imageWidth || !imageHeight || imageWidth <= 0 || imageHeight <= 0) {
    return { w: 1, h: 1 }; // Default fallback
  }

  const aspectRatio = imageWidth / imageHeight;

  // Thresholds adjusted to show complete images with letterboxing/pillarboxing
  // We use grid sizes that can contain the image without cropping
  //
  // Ultra-wide (ratio > 2.5): 3x1 container (ratio 3.0) or 4x1 (ratio 4.0)
  // Very wide (ratio > 2.0): 3x1 container (ratio 3.0)
  // Wide/landscape (ratio > 1.1): 2x1 container (ratio 2.0) - includes 16:9, 4:3
  // Square-ish (ratio 0.9-1.1): 1x1 container (ratio 1.0)
  // Portrait (ratio < 0.9): 1x2 container (ratio 0.5)
  // Very tall (ratio < 0.4): 1x3 container (ratio 0.33)

  if (aspectRatio > 3.0) {
    // Ultra-wide panoramic → 4x1
    return { w: 4, h: 1 };
  } else if (aspectRatio > 2.0) {
    // Very wide → 3x1
    return { w: 3, h: 1 };
  } else if (aspectRatio > 1.1) {
    // Landscape (16:9, 4:3, etc.) → 2x1 (shows complete with pillarboxing if needed)
    return { w: 2, h: 1 };
  } else if (aspectRatio >= 0.9) {
    // Square-ish → 1x1
    return { w: 1, h: 1 };
  } else if (aspectRatio >= 0.4) {
    // Portrait (3:4, 9:16) → 1x2
    return { w: 1, h: 2 };
  } else {
    // Very tall → 1x3
    return { w: 1, h: 3 };
  }
}

/**
 * Load image and get its dimensions
 * Returns a promise with width and height
 */
export function getImageDimensions(imageUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    img.src = imageUrl;
  });
}

/**
 * Create a new DashboardWebcam with default grid position
 */
export function createDashboardWebcam(
  webcamId: string,
  existingWebcams: DashboardWebcam[],
  cols: number = DEFAULT_GRID_CONFIG.columns
): DashboardWebcam {
  const layout = toGridLayout(existingWebcams);
  const { x, y } = getNextAvailablePosition(layout, cols);

  return {
    webcamId,
    position: existingWebcams.length,
    gridX: x,
    gridY: y,
    gridW: 1,
    gridH: 1,
  };
}

/**
 * Create a new DashboardWebcam with optimal grid size based on image dimensions
 */
export function createDashboardWebcamWithSize(
  webcamId: string,
  existingWebcams: DashboardWebcam[],
  gridW: number,
  gridH: number,
  cols: number = DEFAULT_GRID_CONFIG.columns
): DashboardWebcam {
  const layout = toGridLayout(existingWebcams);
  const { x, y } = getNextAvailablePosition(layout, cols);

  return {
    webcamId,
    position: existingWebcams.length,
    gridX: x,
    gridY: y,
    gridW: Math.min(gridW, cols), // Don't exceed column count
    gridH,
  };
}
