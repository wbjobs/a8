import type { DrawElement, Viewport, ContentDensity, Point } from '@/../shared/types';

export function calculateContentDensity(
  elements: DrawElement[],
  viewport: Viewport,
  gridSize: number = 100
): ContentDensity[][] {
  const densityMap: Map<string, ContentDensity> = new Map();

  elements.forEach((el) => {
    el.points.forEach((point) => {
      const worldX = (point.x - viewport.x) / viewport.scale;
      const worldY = (point.y - viewport.y) / viewport.scale;
      const gridX = Math.floor(worldX / gridSize);
      const gridY = Math.floor(worldY / gridSize);
      const key = `${gridX},${gridY}`;

      if (!densityMap.has(key)) {
        densityMap.set(key, { gridX, gridY, count: 0, elements: [] });
      }
      const cell = densityMap.get(key)!;
      cell.count++;
      if (!cell.elements.includes(el.id)) {
        cell.elements.push(el.id);
      }
    });
  });

  const result: ContentDensity[][] = [];
  densityMap.forEach((cell) => {
    if (!result[cell.gridY]) result[cell.gridY] = [];
    result[cell.gridY][cell.gridX] = cell;
  });

  return result;
}

export function calculateOptimalZoom(
  density: ContentDensity[][],
  currentZoom: number
): number {
  const flatDensity = density.flat().filter(Boolean);
  if (flatDensity.length === 0) return currentZoom;

  const avgDensity =
    flatDensity.reduce((sum, cell) => sum + cell.count, 0) / flatDensity.length;

  if (avgDensity > 50) return currentZoom * 0.8;
  if (avgDensity < 10) return currentZoom * 1.2;

  return currentZoom;
}

export function getDensityHeatmapColor(count: number, maxCount: number): string {
  const ratio = Math.min(count / maxCount, 1);
  const r = Math.floor(255 * ratio);
  const g = Math.floor(255 * (1 - ratio));
  const b = 100;
  return `rgba(${r}, ${g}, ${b}, 0.3)`;
}

export function getBoundingBox(elements: DrawElement[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (elements.length === 0) {
    return { minX: 0, minY: 0, maxX: 1000, maxY: 800 };
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  elements.forEach((el) => {
    el.points.forEach((p) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
  });

  const padding = 50;
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
}

export function calculateFitToScreenZoom(
  elements: DrawElement[],
  screenWidth: number,
  screenHeight: number
): number {
  const bbox = getBoundingBox(elements);
  const contentWidth = bbox.maxX - bbox.minX;
  const contentHeight = bbox.maxY - bbox.minY;

  if (contentWidth === 0 || contentHeight === 0) return 1;

  const scaleX = screenWidth / contentWidth;
  const scaleY = screenHeight / contentHeight;

  return Math.min(scaleX, scaleY) * 0.9;
}

export function calculatePinchZoom(
  currentDistance: number,
  initialDistance: number,
  currentZoom: number,
  elements: DrawElement[],
  viewport: Viewport
): number {
  const baseZoom = currentZoom * (currentDistance / initialDistance);

  const density = calculateContentDensity(elements, viewport);
  const semanticZoom = calculateOptimalZoom(density, baseZoom);

  const minZoom = 0.1;
  const maxZoom = 5;

  return Math.max(minZoom, Math.min(maxZoom, semanticZoom));
}

export function getZoomLevelLabel(zoom: number): string {
  const percentage = Math.round(zoom * 100);
  return `${percentage}%`;
}

export function smoothZoom(
  currentZoom: number,
  targetZoom: number,
  smoothingFactor: number = 0.1
): number {
  return currentZoom + (targetZoom - currentZoom) * smoothingFactor;
}
