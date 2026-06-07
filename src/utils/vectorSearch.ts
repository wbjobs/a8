import type { DrawElement, FeatureVector, SearchResult } from '@/../shared/types';

const VECTOR_DIMENSIONS = 64;

export function extractFeatureVector(element: DrawElement): FeatureVector {
  const points = element.points;

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  let sumX = 0,
    sumY = 0;
  let pathLength = 0;

  points.forEach((p, i) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    sumX += p.x;
    sumY += p.y;

    if (i > 0) {
      const prev = points[i - 1];
      pathLength += Math.hypot(p.x - prev.x, p.y - prev.y);
    }
  });

  const width = maxX - minX;
  const height = maxY - minY;
  const aspectRatio = height > 0 ? width / height : 1;
  const centroidX = sumX / points.length;
  const centroidY = sumY / points.length;

  const vector: number[] = [];

  const gridSize = 8;
  const grid = new Array(gridSize * gridSize).fill(0);

  points.forEach((p) => {
    const gridX = Math.floor(((p.x - minX) / (width || 1)) * (gridSize - 1));
    const gridY = Math.floor(((p.y - minY) / (height || 1)) * (gridSize - 1));
    const clampedX = Math.max(0, Math.min(gridSize - 1, gridX));
    const clampedY = Math.max(0, Math.min(gridSize - 1, gridY));
    grid[clampedY * gridSize + clampedX] = 1;
  });

  vector.push(...grid);

  const normalizedAspectRatio = Math.min(2, Math.max(0.5, aspectRatio)) / 2;
  const normalizedPointCount = Math.min(1, points.length / 100);
  const normalizedPathLength = Math.min(1, pathLength / 1000);

  while (vector.length < VECTOR_DIMENSIONS - 3) {
    vector.push(0);
  }

  vector.push(normalizedAspectRatio, normalizedPointCount, normalizedPathLength);

  return {
    id: `vec-${element.id}`,
    elementId: element.id,
    vector,
    boundingBox: { minX, maxX, minY, maxY },
    centroid: { x: centroidX, y: centroidY },
    aspectRatio,
    pointCount: points.length,
    pathLength,
  };
}

export function cosineSimilarity(vec1: number[], vec2: number[]): number {
  if (vec1.length !== vec2.length) return 0;

  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (let i = 0; i < vec1.length; i++) {
    dotProduct += vec1[i] * vec2[i];
    norm1 += vec1[i] * vec1[i];
    norm2 += vec2[i] * vec2[i];
  }

  norm1 = Math.sqrt(norm1);
  norm2 = Math.sqrt(norm2);

  if (norm1 === 0 || norm2 === 0) return 0;
  return dotProduct / (norm1 * norm2);
}

export function searchSimilarElements(
  queryElement: DrawElement,
  allElements: DrawElement[],
  threshold: number = 0.7,
  maxResults: number = 10
): SearchResult[] {
  if (allElements.length === 0) return [];

  const queryVector = extractFeatureVector(queryElement);

  const results: SearchResult[] = [];

  for (const element of allElements) {
    if (element.id === queryElement.id) continue;

    const elementVector = extractFeatureVector(element);
    const similarity = cosineSimilarity(queryVector.vector, elementVector.vector);

    if (similarity >= threshold) {
      results.push({
        element,
        similarity,
        featureVector: elementVector,
      });
    }
  }

  results.sort((a, b) => b.similarity - a.similarity);
  return results.slice(0, maxResults);
}

export function buildSearchIndex(
  elements: DrawElement[]
): Map<string, FeatureVector> {
  const index = new Map<string, FeatureVector>();
  elements.forEach((element) => {
    index.set(element.id, extractFeatureVector(element));
  });
  return index;
}

export function searchByIndex(
  queryVector: FeatureVector,
  index: Map<string, FeatureVector>,
  elements: Map<string, DrawElement>,
  threshold: number = 0.7,
  maxResults: number = 10
): SearchResult[] {
  const results: SearchResult[] = [];

  index.forEach((vector, elementId) => {
    if (vector.elementId === queryVector.elementId) return;

    const similarity = cosineSimilarity(queryVector.vector, vector.vector);
    const element = elements.get(elementId);

    if (similarity >= threshold && element) {
      results.push({
        element,
        similarity,
        featureVector: vector,
      });
    }
  });

  results.sort((a, b) => b.similarity - a.similarity);
  return results.slice(0, maxResults);
}

export function normalizePoints(points: { x: number; y: number }[]): {
  x: number;
  y: number;
}[] {
  if (points.length === 0) return [];

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;

  points.forEach((p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  });

  const width = maxX - minX || 1;
  const height = maxY - minY || 1;
  const scale = Math.max(width, height);

  return points.map((p) => ({
    x: (p.x - minX) / scale,
    y: (p.y - minY) / scale,
  }));
}
