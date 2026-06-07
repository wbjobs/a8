export type GestureType = 'fist' | 'two-fingers' | 'five-fingers' | 'stroke' | 'none';

export interface GestureResult {
  type: GestureType;
  confidence: number;
  landmarks: number[][];
  timestamp: number;
}

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export type DrawElementType = 'stroke' | 'eraser' | 'text' | 'shape';

export interface DrawElement {
  id: string;
  type: DrawElementType;
  points: Point[];
  color: string;
  width: number;
  userId: string;
  timestamp: number;
  opacity?: number;
  shapeType?: 'rectangle' | 'circle' | 'line' | 'arrow';
  text?: string;
}

export interface User {
  id: string;
  name: string;
  avatar: string;
  color: string;
  cursor: Point | null;
  isConnected: boolean;
}

export interface Room {
  id: string;
  name: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  users: User[];
  hasPassword?: boolean;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface ContentDensity {
  gridX: number;
  gridY: number;
  count: number;
  elements: string[];
}

export interface CreateRoomRequest {
  name: string;
  password?: string;
  userId: string;
  userName: string;
}

export interface CreateRoomResponse {
  roomId: string;
  room: Room;
}

export interface JoinRoomRequest {
  userId: string;
  userName: string;
  password?: string;
}

export interface JoinRoomResponse {
  success: boolean;
  room: Room;
  websocketUrl: string;
}

export type WSMessageType = 'offer' | 'answer' | 'ice-candidate' | 'cursor' | 'join' | 'leave';

export interface WSMessage {
  type: WSMessageType;
  payload: any;
  roomId: string;
  userId: string;
}

export type WSEventType = 'user-joined' | 'user-left' | 'offer' | 'answer' | 'ice-candidate' | 'cursor-update';

export interface WSEvent {
  type: WSEventType;
  payload: any;
  timestamp: number;
}

export interface SaveRequest {
  content: string;
  version: number;
}

export interface SaveResponse {
  version: number;
  s3Key: string;
}

export interface LoadResponse {
  content: string;
  version: number;
  updatedAt: number;
}

export interface ExportResponse {
  url: string;
  format: 'png' | 'pdf';
}

export interface CustomGestureBinding {
  id: string;
  name: string;
  gestureSequence: GestureType[];
  action: 'clear' | 'undo' | 'redo' | 'save' | 'export';
  createdAt: number;
  userId: string;
}

export interface GestureRecordingSession {
  isRecording: boolean;
  recordedGestures: GestureType[];
  startTime: number | null;
}

export interface FeatureVector {
  id: string;
  elementId: string;
  vector: number[];
  boundingBox: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  centroid: { x: number; y: number };
  aspectRatio: number;
  pointCount: number;
  pathLength: number;
}

export interface SearchResult {
  element: DrawElement;
  similarity: number;
  featureVector: FeatureVector;
}

export interface OfflineOperation {
  id: string;
  type: 'add' | 'remove' | 'update';
  element: DrawElement;
  timestamp: number;
  synced: boolean;
}

export interface OfflineState {
  isOnline: boolean;
  pendingOperations: OfflineOperation[];
  lastSyncTime: number | null;
}
