## 1. 架构设计

```mermaid
flowchart TD
    subgraph "前端层"
        A["React + TypeScript"] --> B["Canvas 渲染引擎"]
        A --> C["MediaPipe 手势识别"]
        A --> D["Yjs 客户端"]
        A --> E["WebRTC 点对点连接"]
        C --> F["手势控制器<br/>握拳擦除/两指缩放/五指暂停"]
        F --> G["语义缩放引擎<br/>内容密度分析"]
        G --> B
        D --> H["CRDT 数据同步"]
        E --> I["DataChannel 传输"]
        H --> B
        I --> H
    end
    
    subgraph "信令服务层"
        J["Node.js + Express"]
        J --> K["WebSocket 信令"]
        J --> L["房间会话管理"]
        J --> M["用户状态管理"]
    end
    
    subgraph "持久化层"
        N["AWS S3"] --> O["白板内容存储"]
        P["Redis"] --> Q["会话缓存"]
    end
    
    E -->|信令| K
    D -->|自动保存| L
    L --> N
    L --> P
```

## 2. 技术描述

- **前端框架**: React@18 + TypeScript + Vite
- **样式方案**: TailwindCSS@3 + CSS Variables
- **手势识别**: @mediapipe/hands + @mediapipe/camera_utils
- **画布渲染**: HTML5 Canvas 2D + 自定义渲染引擎
- **实时协同**: Yjs + y-webrtc + y-protocols
- **WebRTC**: simple-peer 封装 DataChannel
- **后端**: Node.js@18 + Express@4 + WebSocket (ws)
- **存储**: AWS S3 SDK v3 + Redis (ioredis)
- **构建工具**: Vite@5
- **状态管理**: Zustand

## 3. 路由定义

| 路由 | 页面组件 | 用途 |
|------|----------|------|
| / | HomePage | 首页，创建/加入房间入口 |
| /room/:roomId | WhiteboardPage | 白板主页面 |
| /rooms | RoomListPage | 房间列表，历史记录 |

## 4. API 定义

### 4.1 TypeScript 类型定义

```typescript
// 手势类型
type GestureType = 'fist' | 'two-fingers' | 'five-fingers' | 'none';

interface GestureResult {
  type: GestureType;
  confidence: number;
  landmarks: number[][];
  timestamp: number;
}

// 绘制元素
interface DrawElement {
  id: string;
  type: 'stroke' | 'eraser' | 'text' | 'shape';
  points: { x: number; y: number; pressure?: number }[];
  color: string;
  width: number;
  userId: string;
  timestamp: number;
  opacity?: number;
}

// 用户信息
interface User {
  id: string;
  name: string;
  avatar: string;
  color: string;
  cursor: { x: number; y: number } | null;
  isConnected: boolean;
}

// 房间信息
interface Room {
  id: string;
  name: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  users: User[];
  password?: string;
}

// 画布视口
interface Viewport {
  x: number;
  y: number;
  scale: number;
}

// 内容密度
interface ContentDensity {
  gridX: number;
  gridY: number;
  count: number;
  elements: string[];
}
```

### 4.2 HTTP API

```typescript
// POST /api/rooms 创建房间
interface CreateRoomRequest {
  name: string;
  password?: string;
  userId: string;
  userName: string;
}

interface CreateRoomResponse {
  roomId: string;
  room: Room;
}

// GET /api/rooms/:roomId 获取房间信息
interface GetRoomResponse {
  room: Room;
  hasPassword: boolean;
}

// POST /api/rooms/:roomId/join 加入房间
interface JoinRoomRequest {
  userId: string;
  userName: string;
  password?: string;
}

interface JoinRoomResponse {
  success: boolean;
  room: Room;
  websocketUrl: string;
}

// GET /api/rooms/:roomId/export 导出白板
interface ExportResponse {
  url: string;
  format: 'png' | 'pdf';
}

// POST /api/rooms/:roomId/save 保存到S3
interface SaveRequest {
  content: string;
  version: number;
}

interface SaveResponse {
  version: number;
  s3Key: string;
}

// GET /api/rooms/:roomId/load 从S3加载
interface LoadResponse {
  content: string;
  version: number;
  updatedAt: number;
}
```

### 4.3 WebSocket 事件

```typescript
// 客户端 -> 服务端
interface WSMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'cursor' | 'join' | 'leave';
  payload: any;
  roomId: string;
  userId: string;
}

// 服务端 -> 客户端
interface WSEvent {
  type: 'user-joined' | 'user-left' | 'offer' | 'answer' | 'ice-candidate' | 'cursor-update';
  payload: any;
  timestamp: number;
}
```

## 5. 服务器架构

```mermaid
flowchart TD
    A["HTTP 服务器<br/>(Express)"] --> B["房间控制器<br/>RoomController"]
    C["WebSocket 服务器<br/>(ws)"] --> D["信令控制器<br/>SignalingController"]
    
    B --> E["房间服务<br/>RoomService"]
    D --> F["信令服务<br/>SignalingService"]
    
    E --> G["会话管理<br/>SessionManager"]
    F --> G
    
    G --> H["Redis 缓存层<br/>SessionRepository"]
    G --> I["S3 存储层<br/>ContentRepository"]
    
    H --> J["Redis 服务器"]
    I --> K["AWS S3"]
```

### 5.1 核心模块职责

| 模块 | 职责 |
|------|------|
| RoomController | 处理房间CRUD HTTP请求 |
| SignalingController | 处理WebRTC信令WebSocket消息 |
| RoomService | 业务逻辑：创建/加入/离开房间 |
| SignalingService | WebRTC信令转发，ICE协商 |
| SessionManager | 管理活跃用户和房间状态 |
| SessionRepository | Redis会话数据存取 |
| ContentRepository | S3白板内容持久化 |

## 6. 数据模型

### 6.1 ER 图

```mermaid
erDiagram
    ROOM ||--o{ USER : has
    ROOM ||--o{ DRAWING : contains
    ROOM ||--o{ VERSION : has
    USER ||--o{ DRAWING : creates
    
    ROOM {
        string id PK
        string name
        string ownerId FK
        string passwordHash
        datetime createdAt
        datetime updatedAt
        int currentVersion
    }
    
    USER {
        string id PK
        string name
        string avatar
        string color
        string roomId FK
        datetime joinedAt
        datetime lastSeen
    }
    
    DRAWING {
        string id PK
        string roomId FK
        string userId FK
        json elementData
        datetime createdAt
    }
    
    VERSION {
        int version PK
        string roomId FK
        string s3Key
        datetime createdAt
        string snapshot
    }
```

### 6.2 Redis 数据结构

```
// 房间用户集合
room:{roomId}:users -> Set<userId>

// 用户会话
user:{userId} -> Hash {
  name,
  avatar,
  color,
  roomId,
  cursorX,
  cursorY,
  lastPing
}

// 房间元数据
room:{roomId} -> Hash {
  name,
  ownerId,
  currentVersion,
  s3Key,
  createdAt
}
```

### 6.3 S3 存储结构

```
whiteboards/
  {roomId}/
    {version}.json      # 全量快照
    delta/
      {timestamp}.json  # 增量操作
    export/
      {timestamp}.png
      {timestamp}.pdf
```

## 7. 核心算法

### 7.1 手势识别算法

```typescript
// 握拳检测：计算手指弯曲度
function detectFist(landmarks: number[][]): boolean {
  const fingertips = [8, 12, 16, 20]; // 四指指尖
  const mcpJoints = [5, 9, 13, 17];  // 四指MCP关节
  
  return fingertips.every((tip, i) => {
    const mcp = landmarks[mcpJoints[i]];
    const tipPos = landmarks[tip];
    return tipPos[1] > mcp[1]; // 指尖y坐标大于MCP（手指弯曲）
  });
}

// 两指缩放：计算拇指和食指距离
function getPinchDistance(landmarks: number[][]): number {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  return Math.hypot(
    thumbTip[0] - indexTip[0],
    thumbTip[1] - indexTip[1]
  );
}

// 五指张开：检测所有手指伸展
function detectFiveFingers(landmarks: number[][]): boolean {
  const fingertips = [4, 8, 12, 16, 20];
  const mcpJoints = [2, 5, 9, 13, 17];
  
  return fingertips.every((tip, i) => {
    const mcp = landmarks[mcpJoints[i]];
    const tipPos = landmarks[tip];
    return tipPos[1] < mcp[1]; // 指尖y坐标小于MCP（手指伸展）
  });
}
```

### 7.2 语义缩放算法

```typescript
// 计算指定区域的内容密度
function calculateContentDensity(
  elements: DrawElement[],
  viewport: Viewport,
  gridSize: number = 100
): ContentDensity[][] {
  const densityMap: Map<string, ContentDensity> = new Map();
  
  elements.forEach(el => {
    el.points.forEach(point => {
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
  
  return Array.from(densityMap.values()).reduce((acc, cell) => {
    if (!acc[cell.gridY]) acc[cell.gridY] = [];
    acc[cell.gridY][cell.gridX] = cell;
    return acc;
  }, [] as ContentDensity[][]);
}

// 根据内容密度计算最优缩放级别
function calculateOptimalZoom(
  density: ContentDensity[][],
  currentZoom: number
): number {
  const avgDensity = density.flat().reduce((sum, cell) => sum + cell.count, 0) / 
                     density.flat().length;
  
  // 密度高时缩小，密度低时放大
  if (avgDensity > 50) return currentZoom * 0.8;  // 内容密集，缩小
  if (avgDensity < 10) return currentZoom * 1.2;  // 内容稀疏，放大
  return currentZoom;
}
```

### 7.3 Yjs 数据同步

```typescript
// Yjs 文档结构
const ydoc = new Y.Doc();
const yElements = ydoc.getArray<DrawElement>('elements');
const yUsers = ydoc.getMap<User>('users');
const yViewport = ydoc.getMap<number>('viewport');

// 监听远程更新
yElements.observe((event) => {
  event.changes.added.forEach(item => {
    renderElement(item.content.getContent()[0]);
  });
  event.changes.deleted.forEach(item => {
    removeElement(item.id);
  });
});

// 本地操作同步
function addElement(element: DrawElement) {
  yElements.push([element]);
}

function deleteElement(id: string) {
  const index = yElements.toArray().findIndex(el => el.id === id);
  if (index !== -1) yElements.delete(index);
}
```
