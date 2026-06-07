import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { WhiteboardCanvas } from '@/components/WhiteboardCanvas';
import { Toolbar } from '@/components/Toolbar';
import { UserList } from '@/components/UserList';
import { AdvancedPanel } from '@/components/AdvancedPanel';
import { useGestureRecognition } from '@/hooks/useGestureRecognition';
import { useYjsCollaboration } from '@/hooks/useYjsCollaboration';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';
import { getCanvasAsDataURL } from '@/utils/canvasRenderer';
import type { DrawElement, GestureResult } from '@/../shared/types';
import { Video, VideoOff, Loader2 } from 'lucide-react';

export const WhiteboardPage: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState(1);
  const autoSaveTimerRef = useRef<number | null>(null);

  const userId = localStorage.getItem('userId') || uuidv4();
  const userName = localStorage.getItem('userName') || 'Anonymous';

  const { setRoomId, setElements, elements, isSyncPaused } = useWhiteboardStore();

  useEffect(() => {
    localStorage.setItem('userId', userId);
  }, [userId]);

  useEffect(() => {
    if (!roomId) {
      navigate('/');
      return;
    }
    setRoomId(roomId);

    const loadRoomContent = async () => {
      try {
        const response = await fetch(
          `http://localhost:3001/api/rooms/${roomId}/load`
        );
        if (response.ok) {
          const data = await response.json();
          if (data.content && data.content !== '[]') {
            const parsedContent = JSON.parse(data.content);
            if (Array.isArray(parsedContent)) {
              setElements(parsedContent);
            }
          }
          setCurrentVersion(data.version || 1);
        }
      } catch (error) {
        console.error('Failed to load room content:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadRoomContent();
  }, [roomId, navigate, setRoomId, setElements]);

  const { addElementYjs, updateCursorYjs } = useYjsCollaboration({
    roomId: roomId || '',
    userId,
    userName,
    signalingUrl: 'ws://localhost:3001',
  });

  const handleGestureChange = useCallback(
    (gesture: GestureResult) => {
      console.log('Gesture detected:', gesture.type, gesture.confidence);
    },
    []
  );

  const handleErase = useCallback(
    (worldX: number, worldY: number) => {
      const eraseRadius = 30;
      const { elements } = useWhiteboardStore.getState();

      elements.forEach((element) => {
        if (element.type === 'eraser') return;

        const hasPointNear = element.points.some(
          (p) => Math.hypot(p.x - worldX, p.y - worldY) < eraseRadius
        );

        if (hasPointNear) {
          useWhiteboardStore.getState().removeElement(element.id);
        }
      });
    },
    []
  );

  const { startRecognition, stopRecognition } = useGestureRecognition({
    videoRef,
    canvasRef,
    onGestureChange: handleGestureChange,
    onErase: handleErase,
  });

  const toggleCamera = async () => {
    if (isCameraEnabled) {
      stopRecognition();
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
      setIsCameraEnabled(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
        await startRecognition();
        setIsCameraEnabled(true);
      } catch (error) {
        console.error('Failed to access camera:', error);
        setLoadError('Failed to access camera. Please check permissions.');
      }
    }
  };

  const handleDrawComplete = useCallback(
    (element: DrawElement) => {
      addElementYjs(element);
    },
    [addElementYjs]
  );

  const handleExport = useCallback(async () => {
    if (!canvasRef.current) return;

    try {
      const dataUrl = getCanvasAsDataURL(canvasRef.current);
      const response = await fetch(
        `http://localhost:3001/api/rooms/${roomId}/export`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: dataUrl,
            format: 'png',
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        window.open(data.url, '_blank');
      }
    } catch (error) {
      console.error('Export failed:', error);
      const link = document.createElement('a');
      link.download = `whiteboard-${roomId}-${Date.now()}.png`;
      link.href = getCanvasAsDataURL(canvasRef.current);
      link.click();
    }
  }, [roomId]);

  const autoSave = useCallback(async () => {
    if (isSyncPaused) return;

    try {
      const content = JSON.stringify(elements);
      const response = await fetch(
        `http://localhost:3001/api/rooms/${roomId}/save`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content,
            version: currentVersion + 1,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        setCurrentVersion(data.version);
      }
    } catch (error) {
      console.error('Auto-save failed:', error);
    }
  }, [roomId, elements, currentVersion, isSyncPaused]);

  useEffect(() => {
    if (isLoading || elements.length === 0) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSave();
    }, 5000);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [elements, isLoading, autoSave]);

  const handleLeaveRoom = useCallback(async () => {
    try {
      await fetch(`http://localhost:3001/api/rooms/${roomId}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
    } catch (error) {
      console.error('Leave room error:', error);
    } finally {
      stopRecognition();
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
      navigate('/');
    }
  }, [roomId, userId, navigate, stopRecognition]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          useWhiteboardStore.getState().undo();
        } else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') {
          e.preventDefault();
          useWhiteboardStore.getState().redo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 size={48} className="animate-spin text-primary mx-auto mb-4" />
          <p className="text-slate-400 font-mono">Loading whiteboard...</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center glass-panel p-8 max-w-md">
          <p className="text-red-400 font-mono mb-4">{loadError}</p>
          <button
            onClick={() => navigate('/')}
            className="glass-button-primary px-6 py-3 font-display font-semibold"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      <video
        ref={videoRef}
        className="absolute bottom-6 right-6 w-48 h-36 object-cover rounded-xl border-2 border-surface-border opacity-80 z-20 hidden"
        playsInline
        muted
      />

      <WhiteboardCanvas
        canvasRef={canvasRef}
        onDrawComplete={handleDrawComplete}
      />

      <Toolbar onExport={handleExport} />

      {roomId && <UserList roomId={roomId} onLeave={handleLeaveRoom} />}

      <AdvancedPanel />

      <button
        onClick={toggleCamera}
        className={`absolute bottom-6 left-1/2 -translate-x-1/2 glass-button flex items-center gap-3 px-6 py-3 z-10 transition-all duration-300 ${
          isCameraEnabled
            ? 'bg-green-500/20 border-green-500/50'
            : 'bg-surface/60'
        }`}
      >
        {isCameraEnabled ? (
          <>
            <Video size={20} className="text-green-400" />
            <span className="font-mono text-sm">
              Gesture Control <span className="text-green-400">ACTIVE</span>
            </span>
          </>
        ) : (
          <>
            <VideoOff size={20} className="text-slate-400" />
            <span className="font-mono text-sm text-slate-400">
              Enable Camera for Gestures
            </span>
          </>
        )}
      </button>

      {isSyncPaused && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 glass-panel px-6 py-3 z-30 border-yellow-500/50">
          <span className="font-display font-semibold text-yellow-400">
            ⏸️ Sync Paused - Changes will not be shared
          </span>
        </div>
      )}

      {elements.length === 0 && !isCameraEnabled && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none z-10">
          <h2 className="text-2xl font-display font-bold text-slate-600 mb-2">
            Start Drawing
          </h2>
          <p className="text-slate-500 font-mono text-sm">
            Or enable camera for gesture control
          </p>
        </div>
      )}
    </div>
  );
};
