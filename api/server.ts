import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import app from './app.js';
import { SignalingService } from './services/SignalingService.js';
import { RoomService } from './services/RoomService.js';
import type { WSMessage } from '@/../shared/types';

const PORT = process.env.PORT || 3001;

const server = http.createServer(app);

const wss = new WebSocketServer({ server, path: '/ws' });
const signalingService = new SignalingService();
const roomService = new RoomService();

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  roomId?: string;
}

wss.on('connection', (ws: ExtendedWebSocket, req) => {
  console.log('New WebSocket connection');

  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const roomId = url.searchParams.get('roomId');
  const userId = url.searchParams.get('userId');

  if (!roomId || !userId) {
    ws.close(4000, 'Missing roomId or userId');
    return;
  }

  ws.roomId = roomId;
  ws.userId = userId;

  signalingService.addClient(roomId, userId, ws);
  console.log(`User ${userId} joined room ${roomId}`);

  ws.on('message', async (data) => {
    try {
      const message: WSMessage = JSON.parse(data.toString());

      if (message.type === 'join') {
        await roomService.pingUser(userId);
      }

      signalingService.handleMessage(message, userId);
    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
    }
  });

  ws.on('ping', () => {
    if (userId) {
      roomService.pingUser(userId);
    }
  });

  ws.on('close', () => {
    console.log(`User ${userId} disconnected from room ${roomId}`);
    if (roomId && userId) {
      signalingService.removeClient(roomId, userId);
      roomService.leaveRoom(roomId, userId);

      signalingService.broadcastToRoom(
        roomId,
        {
          type: 'user-left',
          payload: { userId },
          timestamp: Date.now(),
        },
        userId
      );
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

setInterval(async () => {
  const removedUsers = await roomService.cleanupInactiveUsers();
  removedUsers.forEach((userId) => {
    const clients = wss.clients as Set<ExtendedWebSocket>;
    clients.forEach((client) => {
      if (client.userId === userId && client.readyState === WebSocket.OPEN) {
        client.close(4001, 'Connection timeout');
      }
    });
  });
}, 30000);

server.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`);
  console.log(`HTTP: http://localhost:${PORT}`);
  console.log(`WebSocket: ws://localhost:${PORT}/ws`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received');
  wss.close(() => {
    console.log('WebSocket server closed');
  });
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received');
  wss.close(() => {
    console.log('WebSocket server closed');
  });
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;
