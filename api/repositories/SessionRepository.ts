import Redis from 'ioredis';
import dotenv from 'dotenv';
import type { User, Room } from '@/../shared/types';

dotenv.config();

export class SessionRepository {
  private redis: Redis;
  private sessionTimeout: number;
  private maxUsersPerRoom: number;

  constructor() {
    const redisHost = process.env.REDIS_HOST || 'localhost';
    const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
    const redisPassword = process.env.REDIS_PASSWORD;

    this.redis = new Redis({
      host: redisHost,
      port: redisPort,
      password: redisPassword || undefined,
    });

    this.sessionTimeout = parseInt(process.env.SESSION_TIMEOUT || '86400000', 10);
    this.maxUsersPerRoom = parseInt(process.env.MAX_USERS_PER_ROOM || '10', 10);
  }

  async getRoom(roomId: string): Promise<Room | null> {
    try {
      const roomData = await this.redis.hgetall(`room:${roomId}`);
      if (!roomData || Object.keys(roomData).length === 0) {
        return null;
      }

      const users = await this.getRoomUsers(roomId);

      return {
        id: roomId,
        name: roomData.name,
        ownerId: roomData.ownerId,
        createdAt: parseInt(roomData.createdAt, 10),
        updatedAt: parseInt(roomData.updatedAt, 10),
        users,
        hasPassword: !!roomData.passwordHash,
      };
    } catch (error) {
      console.error('Error getting room:', error);
      return null;
    }
  }

  async createRoom(
    roomId: string,
    name: string,
    ownerId: string,
    passwordHash?: string
  ): Promise<Room> {
    const now = Date.now();

    const roomData: Record<string, string> = {
      name,
      ownerId,
      createdAt: now.toString(),
      updatedAt: now.toString(),
      currentVersion: '1',
    };

    if (passwordHash) {
      roomData.passwordHash = passwordHash;
    }

    await this.redis.hset(`room:${roomId}`, roomData);
    await this.redis.expire(`room:${roomId}`, this.sessionTimeout / 1000);

    return {
      id: roomId,
      name,
      ownerId,
      createdAt: now,
      updatedAt: now,
      users: [],
      hasPassword: !!passwordHash,
    };
  }

  async updateRoomVersion(roomId: string, version: number): Promise<void> {
    await this.redis.hset(`room:${roomId}`, {
      currentVersion: version.toString(),
      updatedAt: Date.now().toString(),
    });
  }

  async getRoomPasswordHash(roomId: string): Promise<string | null> {
    return this.redis.hget(`room:${roomId}`, 'passwordHash');
  }

  async getUser(userId: string): Promise<User | null> {
    try {
      const userData = await this.redis.hgetall(`user:${userId}`);
      if (!userData || Object.keys(userData).length === 0) {
        return null;
      }

      return {
        id: userId,
        name: userData.name,
        avatar: userData.avatar,
        color: userData.color,
        cursor:
          userData.cursorX && userData.cursorY
            ? { x: parseFloat(userData.cursorX), y: parseFloat(userData.cursorY) }
            : null,
        isConnected: userData.isConnected === 'true',
      };
    } catch (error) {
      console.error('Error getting user:', error);
      return null;
    }
  }

  async saveUser(user: User, roomId: string): Promise<void> {
    const userData: Record<string, string> = {
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      color: user.color,
      roomId,
      isConnected: user.isConnected.toString(),
      lastPing: Date.now().toString(),
    };

    if (user.cursor) {
      userData.cursorX = user.cursor.x.toString();
      userData.cursorY = user.cursor.y.toString();
    }

    await this.redis.hset(`user:${user.id}`, userData);
    await this.redis.expire(`user:${user.id}`, this.sessionTimeout / 1000);
  }

  async updateUserCursor(userId: string, x: number, y: number): Promise<void> {
    await this.redis.hset(`user:${userId}`, {
      cursorX: x.toString(),
      cursorY: y.toString(),
      lastPing: Date.now().toString(),
    });
  }

  async addUserToRoom(roomId: string, userId: string): Promise<boolean> {
    const userCount = await this.redis.scard(`room:${roomId}:users`);
    if (userCount >= this.maxUsersPerRoom) {
      return false;
    }

    await this.redis.sadd(`room:${roomId}:users`, userId);
    await this.redis.hset(`room:${roomId}`, {
      updatedAt: Date.now().toString(),
    });
    return true;
  }

  async removeUserFromRoom(roomId: string, userId: string): Promise<void> {
    await this.redis.srem(`room:${roomId}:users`, userId);
    await this.redis.hdel(`user:${userId}`, 'roomId');
  }

  async getRoomUsers(roomId: string): Promise<User[]> {
    const userIds = await this.redis.smembers(`room:${roomId}:users`);
    const users: User[] = [];

    for (const userId of userIds) {
      const user = await this.getUser(userId);
      if (user) {
        users.push(user);
      }
    }

    return users;
  }

  async getUserRoomId(userId: string): Promise<string | null> {
    return this.redis.hget(`user:${userId}`, 'roomId');
  }

  async setUserConnected(userId: string, connected: boolean): Promise<void> {
    await this.redis.hset(`user:${userId}`, {
      isConnected: connected.toString(),
      lastPing: Date.now().toString(),
    });
  }

  async pingUser(userId: string): Promise<void> {
    await this.redis.hset(`user:${userId}`, {
      lastPing: Date.now().toString(),
    });
  }

  async cleanupInactiveUsers(): Promise<string[]> {
    const now = Date.now();
    const timeout = 30000;
    const removedUsers: string[] = [];

    const stream = this.redis.scanStream({
      match: 'user:*',
      count: 100,
    });

    for await (const keys of stream) {
      for (const key of keys) {
        const userId = key.replace('user:', '');
        const lastPing = await this.redis.hget(key, 'lastPing');
        const roomId = await this.redis.hget(key, 'roomId');

        if (lastPing && now - parseInt(lastPing, 10) > timeout) {
          if (roomId) {
            await this.removeUserFromRoom(roomId, userId);
          }
          await this.redis.del(key);
          removedUsers.push(userId);
        }
      }
    }

    return removedUsers;
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}
