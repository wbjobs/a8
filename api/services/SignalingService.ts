import { WebSocket } from 'ws';
import type { WSMessage, WSEvent } from '@/../shared/types';

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  roomId: string;
}

export class SignalingService {
  private clients: Map<string, ConnectedClient[]> = new Map();

  addClient(roomId: string, userId: string, ws: WebSocket): void {
    if (!this.clients.has(roomId)) {
      this.clients.set(roomId, []);
    }

    const roomClients = this.clients.get(roomId)!;

    const existingIndex = roomClients.findIndex((c) => c.userId === userId);
    if (existingIndex !== -1) {
      roomClients[existingIndex].ws.close();
      roomClients.splice(existingIndex, 1);
    }

    roomClients.push({ ws, userId, roomId });
  }

  removeClient(roomId: string, userId: string): void {
    const roomClients = this.clients.get(roomId);
    if (!roomClients) return;

    const index = roomClients.findIndex((c) => c.userId === userId);
    if (index !== -1) {
      roomClients.splice(index, 1);
    }

    if (roomClients.length === 0) {
      this.clients.delete(roomId);
    }
  }

  getRoomClients(roomId: string): ConnectedClient[] {
    return this.clients.get(roomId) || [];
  }

  broadcastToRoom(roomId: string, message: WSEvent, excludeUserId?: string): void {
    const roomClients = this.getRoomClients(roomId);

    roomClients.forEach((client) => {
      if (client.userId !== excludeUserId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(message));
      }
    });
  }

  sendToClient(roomId: string, targetUserId: string, message: WSEvent): boolean {
    const roomClients = this.getRoomClients(roomId);
    const targetClient = roomClients.find((c) => c.userId === targetUserId);

    if (targetClient && targetClient.ws.readyState === WebSocket.OPEN) {
      targetClient.ws.send(JSON.stringify(message));
      return true;
    }

    return false;
  }

  handleMessage(message: WSMessage, senderUserId: string): void {
    const { type, payload, roomId } = message;

    const event: WSEvent = {
      type: this.mapMessageType(type),
      payload,
      timestamp: Date.now(),
    };

    switch (type) {
      case 'offer':
      case 'answer':
      case 'ice-candidate': {
        const targetUserId = payload.targetUserId;
        if (targetUserId) {
          this.sendToClient(roomId, targetUserId, {
            ...event,
            payload: {
              ...payload,
              fromUserId: senderUserId,
            },
          });
        }
        break;
      }

      case 'cursor': {
        this.broadcastToRoom(
          roomId,
          {
            ...event,
            type: 'cursor-update',
            payload: {
              ...payload,
              userId: senderUserId,
            },
          },
          senderUserId
        );
        break;
      }

      case 'join': {
        this.broadcastToRoom(
          roomId,
          {
            ...event,
            type: 'user-joined',
            payload: {
              ...payload,
              userId: senderUserId,
            },
          },
          senderUserId
        );
        break;
      }

      case 'leave': {
        this.broadcastToRoom(
          roomId,
          {
            ...event,
            type: 'user-left',
            payload: {
              userId: senderUserId,
            },
          },
          senderUserId
        );
        break;
      }
    }
  }

  private mapMessageType(type: string): WSEvent['type'] {
    const mapping: Record<string, WSEvent['type']> = {
      offer: 'offer',
      answer: 'answer',
      'ice-candidate': 'ice-candidate',
      cursor: 'cursor-update',
      join: 'user-joined',
      leave: 'user-left',
    };

    return mapping[type] || 'cursor-update';
  }

  getRoomUserCount(roomId: string): number {
    return this.getRoomClients(roomId).length;
  }

  isUserInRoom(roomId: string, userId: string): boolean {
    return this.getRoomClients(roomId).some((c) => c.userId === userId);
  }

  getActiveRooms(): string[] {
    return Array.from(this.clients.keys());
  }

  disconnectAll(): void {
    this.clients.forEach((roomClients) => {
      roomClients.forEach((client) => {
        client.ws.close();
      });
    });
    this.clients.clear();
  }
}
