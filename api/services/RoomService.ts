import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { SessionRepository } from '../repositories/SessionRepository';
import { ContentRepository } from '../repositories/ContentRepository';
import type {
  Room,
  User,
  CreateRoomRequest,
  CreateRoomResponse,
  JoinRoomRequest,
  JoinRoomResponse,
  SaveRequest,
  SaveResponse,
  LoadResponse,
} from '@/../shared/types';

export class RoomService {
  private sessionRepository: SessionRepository;
  private contentRepository: ContentRepository;

  constructor() {
    this.sessionRepository = new SessionRepository();
    this.contentRepository = new ContentRepository();
  }

  async createRoom(request: CreateRoomRequest): Promise<CreateRoomResponse> {
    const roomId = uuidv4().slice(0, 8).toUpperCase();

    let passwordHash: string | undefined;
    if (request.password) {
      passwordHash = await bcrypt.hash(request.password, 10);
    }

    const room = await this.sessionRepository.createRoom(
      roomId,
      request.name,
      request.userId,
      passwordHash
    );

    const user: User = {
      id: request.userId,
      name: request.userName,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${request.userId}`,
      color: `hsl(${parseInt(request.userId.slice(0, 8), 16) % 360}, 70%, 60%)`,
      cursor: null,
      isConnected: true,
    };

    await this.sessionRepository.saveUser(user, roomId);
    await this.sessionRepository.addUserToRoom(roomId, request.userId);

    room.users = [user];

    return {
      roomId,
      room,
    };
  }

  async getRoom(roomId: string): Promise<Room | null> {
    return this.sessionRepository.getRoom(roomId);
  }

  async joinRoom(
    roomId: string,
    request: JoinRoomRequest
  ): Promise<JoinRoomResponse> {
    const room = await this.sessionRepository.getRoom(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    if (room.hasPassword) {
      const passwordHash = await this.sessionRepository.getRoomPasswordHash(roomId);
      if (passwordHash && request.password) {
        const isValid = await bcrypt.compare(request.password, passwordHash);
        if (!isValid) {
          throw new Error('Invalid password');
        }
      } else {
        throw new Error('Password required');
      }
    }

    const added = await this.sessionRepository.addUserToRoom(roomId, request.userId);
    if (!added) {
      throw new Error('Room is full');
    }

    const existingUser = await this.sessionRepository.getUser(request.userId);
    let user: User;

    if (existingUser) {
      user = {
        ...existingUser,
        name: request.userName,
        isConnected: true,
      };
    } else {
      user = {
        id: request.userId,
        name: request.userName,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${request.userId}`,
        color: `hsl(${parseInt(request.userId.slice(0, 8), 16) % 360}, 70%, 60%)`,
        cursor: null,
        isConnected: true,
      };
    }

    await this.sessionRepository.saveUser(user, roomId);

    const updatedRoom = await this.sessionRepository.getRoom(roomId);

    return {
      success: true,
      room: updatedRoom!,
      websocketUrl: `ws://localhost:3001`,
    };
  }

  async leaveRoom(roomId: string, userId: string): Promise<void> {
    await this.sessionRepository.removeUserFromRoom(roomId, userId);
    await this.sessionRepository.setUserConnected(userId, false);
  }

  async saveContent(
    roomId: string,
    request: SaveRequest
  ): Promise<SaveResponse> {
    const room = await this.sessionRepository.getRoom(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    const result = await this.contentRepository.saveContent({
      roomId,
      content: request.content,
      version: request.version,
    });

    await this.sessionRepository.updateRoomVersion(roomId, request.version);

    return result;
  }

  async loadContent(roomId: string): Promise<LoadResponse> {
    const content = await this.contentRepository.loadContent(roomId);

    if (!content) {
      return {
        content: '[]',
        version: 1,
        updatedAt: Date.now(),
      };
    }

    return content;
  }

  async exportWhiteboard(
    roomId: string,
    imageData: string,
    format: 'png' | 'pdf'
  ): Promise<{ url: string; format: 'png' | 'pdf' }> {
    const url = await this.contentRepository.exportImage(roomId, imageData, format);
    return { url, format };
  }

  async getUserRooms(userId: string): Promise<Room[]> {
    return [];
  }

  async listVersions(
    roomId: string
  ): Promise<{ version: number; updatedAt: number; s3Key: string }[]> {
    return this.contentRepository.listVersions(roomId);
  }

  async pingUser(userId: string): Promise<void> {
    await this.sessionRepository.pingUser(userId);
  }

  async cleanupInactiveUsers(): Promise<string[]> {
    return this.sessionRepository.cleanupInactiveUsers();
  }

  async disconnect(): Promise<void> {
    await this.sessionRepository.disconnect();
  }
}
