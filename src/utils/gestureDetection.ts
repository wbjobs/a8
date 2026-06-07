import type { GestureType, GestureResult } from '@/../shared/types';

interface Landmark {
  x: number;
  y: number;
  z?: number;
}

type LandmarkArray = number[][] | Landmark[];

const FINGERTIPS = [4, 8, 12, 16, 20];
const MCP_JOINTS = [2, 5, 9, 13, 17];
const PIP_JOINTS = [3, 6, 10, 14, 18];

function getPos(landmark: number[] | Landmark): [number, number] {
  if (Array.isArray(landmark)) {
    return [landmark[0], landmark[1]];
  }
  return [landmark.x, landmark.y];
}

export function detectFist(landmarks: LandmarkArray): boolean {
  const fingertips = [8, 12, 16, 20];
  const mcpJoints = [5, 9, 13, 17];

  return fingertips.every((tip, i) => {
    const [, mcpY] = getPos(landmarks[mcpJoints[i]]);
    const [, tipY] = getPos(landmarks[tip]);
    return tipY > mcpY;
  });
}

export function getPinchDistance(landmarks: LandmarkArray): number {
  const [thumbX, thumbY] = getPos(landmarks[4]);
  const [indexX, indexY] = getPos(landmarks[8]);
  return Math.hypot(thumbX - indexX, thumbY - indexY);
}

export function detectFiveFingers(landmarks: LandmarkArray): boolean {
  return FINGERTIPS.every((tip, i) => {
    const [, mcpY] = getPos(landmarks[MCP_JOINTS[i]]);
    const [, tipY] = getPos(landmarks[tip]);
    return tipY < mcpY;
  });
}

export function detectTwoFingers(landmarks: LandmarkArray): boolean {
  const [, indexTipY] = getPos(landmarks[8]);
  const [, indexPipY] = getPos(landmarks[6]);
  const [, middleTipY] = getPos(landmarks[12]);
  const [, middlePipY] = getPos(landmarks[10]);
  const [, ringTipY] = getPos(landmarks[16]);
  const [, ringPipY] = getPos(landmarks[14]);
  const [, pinkyTipY] = getPos(landmarks[20]);
  const [, pinkyPipY] = getPos(landmarks[18]);

  const indexExtended = indexTipY < indexPipY;
  const middleExtended = middleTipY < middlePipY;
  const ringClosed = ringTipY > ringPipY;
  const pinkyClosed = pinkyTipY > pinkyPipY;

  return indexExtended && middleExtended && ringClosed && pinkyClosed;
}

export function calculateFingerAngle(
  p1: number[] | Landmark,
  p2: number[] | Landmark,
  p3: number[] | Landmark
): number {
  const [x1, y1] = getPos(p1);
  const [x2, y2] = getPos(p2);
  const [x3, y3] = getPos(p3);

  const v1 = { x: x1 - x2, y: y1 - y2 };
  const v2 = { x: x3 - x2, y: y3 - y2 };

  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
  const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

  const cosAngle = dot / (mag1 * mag2);
  return Math.acos(Math.max(-1, Math.min(1, cosAngle))) * (180 / Math.PI);
}

export function calculateConfidence(
  landmarks: LandmarkArray,
  gestureType: GestureType
): number {
  let confidence = 0.8;

  for (let i = 0; i < 5; i++) {
    const tip = landmarks[FINGERTIPS[i]];
    const pip = landmarks[PIP_JOINTS[i]];
    const mcp = landmarks[MCP_JOINTS[i]];

    const angle = calculateFingerAngle(tip, pip, mcp);

    if (gestureType === 'fist') {
      if (angle > 160) confidence -= 0.05;
      if (angle < 90) confidence += 0.03;
    } else if (gestureType === 'five-fingers') {
      if (angle < 160) confidence -= 0.05;
      if (angle > 170) confidence += 0.03;
    }
  }

  return Math.max(0, Math.min(1, confidence));
}

function toNumberArray(landmarks: LandmarkArray): number[][] {
  return landmarks.map((lm) => {
    if (Array.isArray(lm)) return lm;
    return [lm.x, lm.y, lm.z || 0];
  });
}

export function detectGesture(landmarks: LandmarkArray): GestureResult {
  const timestamp = Date.now();
  const landmarksArr = toNumberArray(landmarks);

  if (detectFiveFingers(landmarks)) {
    return {
      type: 'five-fingers',
      confidence: calculateConfidence(landmarks, 'five-fingers'),
      landmarks: landmarksArr,
      timestamp,
    };
  }

  if (detectFist(landmarks)) {
    return {
      type: 'fist',
      confidence: calculateConfidence(landmarks, 'fist'),
      landmarks: landmarksArr,
      timestamp,
    };
  }

  if (detectTwoFingers(landmarks)) {
    return {
      type: 'two-fingers',
      confidence: 0.85,
      landmarks: landmarksArr,
      timestamp,
    };
  }

  return {
    type: 'none',
    confidence: 0.5,
    landmarks: landmarksArr,
    timestamp,
  };
}

export function getGesturePosition(landmarks: LandmarkArray): { x: number; y: number } {
  const [indexX, indexY] = getPos(landmarks[8]);
  const [middleX, middleY] = getPos(landmarks[12]);

  return {
    x: (indexX + middleX) / 2,
    y: (indexY + middleY) / 2,
  };
}
