import express from 'express';
import { RoomService } from '../services/RoomService';
import type {
  CreateRoomRequest,
  JoinRoomRequest,
  SaveRequest,
} from '@/../shared/types';

const router = express.Router();
const roomService = new RoomService();

router.post('/', async (req, res) => {
  try {
    const request: CreateRoomRequest = req.body;

    if (!request.name || !request.userId || !request.userName) {
      return res.status(400).json({
        error: 'Missing required fields: name, userId, userName',
      });
    }

    const response = await roomService.createRoom(request);
    res.json(response);
  } catch (error) {
    console.error('Error creating room:', error);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

router.get('/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const room = await roomService.getRoom(roomId.toUpperCase());

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.json({
      room: {
        ...room,
        hasPassword: room.hasPassword,
      },
    });
  } catch (error) {
    console.error('Error getting room:', error);
    res.status(500).json({ error: 'Failed to get room' });
  }
});

router.post('/:roomId/join', async (req, res) => {
  try {
    const { roomId } = req.params;
    const request: JoinRoomRequest = req.body;

    if (!request.userId || !request.userName) {
      return res.status(400).json({
        error: 'Missing required fields: userId, userName',
      });
    }

    const response = await roomService.joinRoom(roomId.toUpperCase(), request);
    res.json(response);
  } catch (error) {
    console.error('Error joining room:', error);
    const message = error instanceof Error ? error.message : 'Failed to join room';

    if (message === 'Room not found') {
      return res.status(404).json({ error: message });
    }
    if (message === 'Invalid password' || message === 'Password required') {
      return res.status(401).json({ error: message });
    }
    if (message === 'Room is full') {
      return res.status(403).json({ error: message });
    }

    res.status(500).json({ error: message });
  }
});

router.post('/:roomId/leave', async (req, res) => {
  try {
    const { roomId } = req.params;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }

    await roomService.leaveRoom(roomId.toUpperCase(), userId);
    res.json({ success: true });
  } catch (error) {
    console.error('Error leaving room:', error);
    res.status(500).json({ error: 'Failed to leave room' });
  }
});

router.post('/:roomId/save', async (req, res) => {
  try {
    const { roomId } = req.params;
    const request: SaveRequest = req.body;

    const response = await roomService.saveContent(roomId.toUpperCase(), request);
    res.json(response);
  } catch (error) {
    console.error('Error saving content:', error);
    const message = error instanceof Error ? error.message : 'Failed to save content';

    if (message === 'Room not found') {
      return res.status(404).json({ error: message });
    }

    res.status(500).json({ error: message });
  }
});

router.get('/:roomId/load', async (req, res) => {
  try {
    const { roomId } = req.params;
    const response = await roomService.loadContent(roomId.toUpperCase());
    res.json(response);
  } catch (error) {
    console.error('Error loading content:', error);
    res.status(500).json({ error: 'Failed to load content' });
  }
});

router.post('/:roomId/export', async (req, res) => {
  try {
    const { roomId } = req.params;
    const { imageData, format } = req.body;

    if (!imageData) {
      return res.status(400).json({ error: 'Missing imageData' });
    }

    const response = await roomService.exportWhiteboard(
      roomId.toUpperCase(),
      imageData,
      format || 'png'
    );
    res.json(response);
  } catch (error) {
    console.error('Error exporting whiteboard:', error);
    res.status(500).json({ error: 'Failed to export whiteboard' });
  }
});

router.get('/:roomId/versions', async (req, res) => {
  try {
    const { roomId } = req.params;
    const versions = await roomService.listVersions(roomId.toUpperCase());
    res.json({ versions });
  } catch (error) {
    console.error('Error listing versions:', error);
    res.status(500).json({ error: 'Failed to list versions' });
  }
});

export default router;
