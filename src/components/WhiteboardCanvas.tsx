import React, { useRef, useEffect, useCallback, useState } from 'react';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';
import { renderAllElements, drawCursor, screenToWorld } from '@/utils/canvasRenderer';
import { offlineSyncManager } from '@/utils/offlineSync';
import type { DrawElement } from '@/../shared/types';

interface WhiteboardCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  onDrawComplete?: (element: DrawElement) => void;
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  canvasRef,
  onDrawComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>(0);
  const isPanningRef = useRef(false);
  const lastPanPosRef = useRef({ x: 0, y: 0 });

  const {
    elements,
    currentStroke,
    isDrawing,
    viewport,
    users,
    tool,
    startDrawing,
    continueDrawing,
    finishDrawing,
    setViewport,
    currentGesture,
  } = useWhiteboardStore();

  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const getCanvasContext = useCallback(() => {
    if (!canvasRef.current) return null;
    return canvasRef.current.getContext('2d');
  }, [canvasRef]);

  const render = useCallback(() => {
    const ctx = getCanvasContext();
    if (!ctx || !canvasRef.current) return;

    const allElements = currentStroke
      ? [...elements, currentStroke]
      : elements;

    renderAllElements(
      ctx,
      allElements,
      viewport,
      canvasRef.current.width,
      canvasRef.current.height
    );

    users.forEach((user) => {
      if (user.cursor && user.isConnected) {
        drawCursor(
          ctx,
          user.cursor.x,
          user.cursor.y,
          user.color,
          user.name,
          viewport
        );
      }
    });
  }, [getCanvasContext, elements, currentStroke, viewport, users]);

  useEffect(() => {
    const animate = () => {
      render();
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [render]);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current && canvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        setCanvasSize({ width, height });
        canvasRef.current.width = width;
        canvasRef.current.height = height;
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);

    return () => {
      window.removeEventListener('resize', updateSize);
    };
  }, [canvasRef]);

  const getCanvasPosition = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!canvasRef.current) return null;

      const rect = canvasRef.current.getBoundingClientRect();
      let clientX: number, clientY: number;

      if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = e.clientX;
        clientY = e.clientY;
      }

      return screenToWorld(clientX, clientY, viewport, rect);
    },
    [canvasRef, viewport]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1 || e.button === 2) {
        isPanningRef.current = true;
        lastPanPosRef.current = { x: e.clientX, y: e.clientY };
        return;
      }

      const pos = getCanvasPosition(e);
      if (!pos) return;

      startDrawing(pos.x, pos.y);
    },
    [getCanvasPosition, startDrawing]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanningRef.current) {
        const dx = e.clientX - lastPanPosRef.current.x;
        const dy = e.clientY - lastPanPosRef.current.y;

        setViewport({
          x: viewport.x + dx,
          y: viewport.y + dy,
        });

        lastPanPosRef.current = { x: e.clientX, y: e.clientY };
        return;
      }

      if (!isDrawing) return;

      const pos = getCanvasPosition(e);
      if (!pos) return;

      continueDrawing(pos.x, pos.y);
    },
    [isDrawing, getCanvasPosition, continueDrawing, viewport, setViewport]
  );

  const handleMouseUp = useCallback(() => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }

    if (isDrawing && currentStroke) {
      onDrawComplete?.(currentStroke);
      offlineSyncManager.addOperation('add', currentStroke);
    }
    finishDrawing();
  }, [isDrawing, currentStroke, finishDrawing, onDrawComplete]);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      if (!canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.max(0.1, Math.min(5, viewport.scale * zoomFactor));

      const worldX = (mouseX - viewport.x) / viewport.scale;
      const worldY = (mouseY - viewport.y) / viewport.scale;

      setViewport({
        x: mouseX - worldX * newScale,
        y: mouseY - worldY * newScale,
        scale: newScale,
      });
    },
    [canvasRef, viewport, setViewport]
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 1) {
        const pos = getCanvasPosition(e);
        if (!pos) return;
        startDrawing(pos.x, pos.y);
      }
    },
    [getCanvasPosition, startDrawing]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 1 && isDrawing) {
        const pos = getCanvasPosition(e);
        if (!pos) return;
        continueDrawing(pos.x, pos.y);
      }
    },
    [isDrawing, getCanvasPosition, continueDrawing]
  );

  const handleTouchEnd = useCallback(() => {
    if (isDrawing && currentStroke) {
      onDrawComplete?.(currentStroke);
    }
    finishDrawing();
  }, [isDrawing, currentStroke, finishDrawing, onDrawComplete]);

  const getCursorClass = () => {
    if (isPanningRef.current) return 'canvas-cursor-grabbing';
    if (currentGesture?.type === 'fist' || tool.currentTool === 'eraser')
      return 'canvas-cursor-erase';
    return 'canvas-cursor-draw';
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-background"
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 ${getCursorClass()}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onContextMenu={(e) => e.preventDefault()}
      />

      <div className="absolute bottom-6 left-6 glass-panel px-4 py-2 text-sm font-mono">
        <span className="text-slate-400">Zoom: </span>
        <span className="text-primary font-semibold">
          {Math.round(viewport.scale * 100)}%
        </span>
      </div>

      {currentGesture && currentGesture.type !== 'none' && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-3 glass-panel px-6 py-3">
          <div
            className={`w-4 h-4 rounded-full gesture-pulse ${
              currentGesture.type === 'fist'
                ? 'bg-red-500'
                : currentGesture.type === 'two-fingers'
                ? 'bg-primary'
                : 'bg-accent'
            }`}
          />
          <span className="font-display text-lg font-semibold capitalize">
            {currentGesture.type === 'fist' && 'Eraser Mode'}
            {currentGesture.type === 'two-fingers' && 'Zoom Mode'}
            {currentGesture.type === 'five-fingers' && 'Sync Paused'}
          </span>
          <div className="w-24 h-2 bg-surface-light rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-200"
              style={{ width: `${currentGesture.confidence * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
