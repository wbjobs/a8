import { useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';
import type { DrawElement, User, WSMessage } from '@/../shared/types';
import { v4 as uuidv4 } from 'uuid';

interface UseYjsCollaborationOptions {
  roomId: string;
  userId: string;
  userName: string;
  signalingUrl?: string;
}

export function useYjsCollaboration({
  roomId,
  userId,
  userName,
  signalingUrl = 'ws://localhost:3001',
}: UseYjsCollaborationOptions) {
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebrtcProvider | null>(null);
  const yElementsRef = useRef<Y.Array<DrawElement> | null>(null);
  const yUsersRef = useRef<Y.Map<User> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const isInitializedRef = useRef(false);

  const {
    setElements,
    addElement,
    removeElement,
    setCurrentUser,
    addUser,
    removeUser,
    updateUserCursor,
    users,
    isSyncPaused,
  } = useWhiteboardStore();

  const connectWebSocket = useCallback(() => {
    const ws = new WebSocket(signalingUrl);

    ws.onopen = () => {
      console.log('WebSocket connected');
      const joinMessage: WSMessage = {
        type: 'join',
        payload: { name: userName },
        roomId,
        userId,
      };
      ws.send(JSON.stringify(joinMessage));
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('Received message:', message.type);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    wsRef.current = ws;
    return ws;
  }, [signalingUrl, roomId, userId, userName]);

  const initializeYjs = useCallback(() => {
    if (isInitializedRef.current) return;

    const ydoc = new Y.Doc();
    const yElements = ydoc.getArray<DrawElement>('elements');
    const yUsers = ydoc.getMap<User>('users');

    const provider = new WebrtcProvider(roomId, ydoc, {
      signaling: [signalingUrl],
      password: undefined,
      peerOpts: {
        initiatorConfig: {
          ordered: true,
          reliable: true,
        },
        responderConfig: {
          ordered: true,
          reliable: true,
        },
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      },
    });

    const currentUser: User = {
      id: userId,
      name: userName,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`,
      color: `hsl(${(parseInt(userId.slice(0, 8), 16) % 360).toString()}, 70%, 60%)`,
      cursor: null,
      isConnected: true,
    };

    setCurrentUser(currentUser);
    yUsers.set(userId, currentUser);

    provider.awareness.setLocalStateField('user', currentUser);

    provider.awareness.on('change', (changes: { added: number[]; updated: number[]; removed: number[] }) => {
      const states = provider.awareness.getStates();

      changes.added.forEach((clientId) => {
        const state = states.get(clientId);
        if (state?.user && state.user.id !== userId) {
          addUser(state.user);
        }
      });

      changes.updated.forEach((clientId) => {
        const state = states.get(clientId);
        if (state?.user && state.user.id !== userId) {
          addUser(state.user);
        }
      });

      changes.removed.forEach((clientId) => {
        const state = states.get(clientId);
        if (state?.user) {
          removeUser(state.user.id);
        }
      });
    });

    yElements.observe((event: Y.YArrayEvent<DrawElement>) => {
      if (isSyncPaused) return;

      event.changes.added.forEach((item) => {
        const element = item.content.getContent()[0] as DrawElement;
        if (element.userId !== userId) {
          addElement(element);
        }
      });

      event.changes.deleted.forEach((item) => {
        const element = item.content.getContent()[0] as DrawElement;
        removeElement(element.id);
      });
    });

    yUsers.observe((event: Y.YMapEvent<User>) => {
      event.keysChanged.forEach((key) => {
        const user = yUsers.get(key);
        if (user && key !== userId) {
          addUser(user);
        }
      });
    });

    const existingElements = yElements.toArray();
    if (existingElements.length > 0) {
      setElements(existingElements);
    }

    ydocRef.current = ydoc;
    providerRef.current = provider;
    yElementsRef.current = yElements;
    yUsersRef.current = yUsers;
    isInitializedRef.current = true;

    console.log('Yjs initialized for room:', roomId);
  }, [
    roomId,
    userId,
    userName,
    signalingUrl,
    setCurrentUser,
    addUser,
    removeUser,
    addElement,
    removeElement,
    setElements,
    isSyncPaused,
  ]);

  const addElementYjs = useCallback(
    (element: DrawElement) => {
      if (yElementsRef.current && !isSyncPaused) {
        yElementsRef.current.push([element]);
      }
    },
    [isSyncPaused]
  );

  const removeElementYjs = useCallback(
    (elementId: string) => {
      if (yElementsRef.current && !isSyncPaused) {
        const index = yElementsRef.current
          .toArray()
          .findIndex((el) => el.id === elementId);
        if (index !== -1) {
          yElementsRef.current.delete(index);
        }
      }
    },
    [isSyncPaused]
  );

  const updateCursorYjs = useCallback(
    (x: number, y: number) => {
      if (providerRef.current) {
        providerRef.current.awareness.setLocalStateField('cursor', { x, y });
      }
      updateUserCursor(userId, x, y);
    },
    [userId, updateUserCursor]
  );

  const getDocumentContent = useCallback(() => {
    if (!ydocRef.current) return null;
    return Y.encodeStateAsUpdate(ydocRef.current);
  }, []);

  const loadDocumentContent = useCallback((data: Uint8Array) => {
    if (ydocRef.current) {
      Y.applyUpdate(ydocRef.current, data);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (providerRef.current) {
      providerRef.current.destroy();
      providerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (ydocRef.current) {
      ydocRef.current.destroy();
      ydocRef.current = null;
    }
    yElementsRef.current = null;
    yUsersRef.current = null;
    isInitializedRef.current = false;
  }, []);

  useEffect(() => {
    initializeYjs();
    connectWebSocket();

    return () => {
      disconnect();
    };
  }, [initializeYjs, connectWebSocket, disconnect]);

  return {
    addElementYjs,
    removeElementYjs,
    updateCursorYjs,
    getDocumentContent,
    loadDocumentContent,
    isConnected: !!providerRef.current?.connected,
    peers: providerRef.current?.awareness
      ? Array.from(providerRef.current.awareness.getStates().keys()).length - 1
      : 0,
  };
}
