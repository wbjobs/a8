import { useEffect, useRef, useCallback } from 'react';
import { Hands, Results } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { detectGesture, getPinchDistance, getGesturePosition } from '@/utils/gestureDetection';
import { matchGestureSequence } from '@/utils/gestureSequenceMatcher';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';
import type { GestureResult, CustomGestureBinding } from '@/../shared/types';

interface UseGestureRecognitionOptions {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  onGestureChange?: (gesture: GestureResult) => void;
  onPinchZoom?: (zoomDelta: number, centerX: number, centerY: number) => void;
  onErase?: (x: number, y: number) => void;
  onPauseToggle?: () => void;
}

const MIN_CONFIDENCE_THRESHOLD = 0.85;
const REQUIRED_CONSECUTIVE_FRAMES = 3;

export function useGestureRecognition({
  videoRef,
  canvasRef,
  onGestureChange,
  onPinchZoom,
  onErase,
  onPauseToggle,
}: UseGestureRecognitionOptions) {
  const handsRef = useRef<Hands | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const lastGestureRef = useRef<string>('none');
  const lastGestureTimeRef = useRef<number>(0);
  const initialPinchDistanceRef = useRef<number | null>(null);
  const lastZoomTimeRef = useRef<number>(0);
  const isErasingRef = useRef<boolean>(false);

  const gestureHistoryRef = useRef<string[]>([]);
  const confirmedGestureRef = useRef<string>('none');

  const {
    setCurrentGesture,
    viewport,
    setViewport,
    setTool,
    setSyncPaused,
    isSyncPaused,
    addToGestureHistory,
    gestureBindings,
    clearCanvas,
    undo,
    redo,
  } = useWhiteboardStore();

  const executeGestureAction = useCallback(
    (binding: CustomGestureBinding) => {
      switch (binding.action) {
        case 'clear':
          clearCanvas();
          break;
        case 'undo':
          undo();
          break;
        case 'redo':
          redo();
          break;
        default:
          break;
      }
    },
    [clearCanvas, undo, redo]
  );

  const validateGesture = useCallback((gestureType: string, confidence: number): boolean => {
    if (confidence < MIN_CONFIDENCE_THRESHOLD) {
      return false;
    }

    gestureHistoryRef.current.push(gestureType);
    if (gestureHistoryRef.current.length > REQUIRED_CONSECUTIVE_FRAMES) {
      gestureHistoryRef.current.shift();
    }

    if (gestureHistoryRef.current.length < REQUIRED_CONSECUTIVE_FRAMES) {
      return false;
    }

    const allSame = gestureHistoryRef.current.every((g) => g === gestureType);
    return allSame;
  }, []);

  const handleResults = useCallback(
    (results: Results) => {
      if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
        setCurrentGesture(null);
        lastGestureRef.current = 'none';
        confirmedGestureRef.current = 'none';
        gestureHistoryRef.current = [];
        initialPinchDistanceRef.current = null;
        isErasingRef.current = false;
        return;
      }

      const landmarks = results.multiHandLandmarks[0];
      const gesture = detectGesture(landmarks);

      const now = Date.now();
      const gestureStableTime = 300;

      const isValid = validateGesture(gesture.type, gesture.confidence);

      if (isValid && gesture.type !== confirmedGestureRef.current) {
        if (now - lastGestureTimeRef.current > gestureStableTime) {
          confirmedGestureRef.current = gesture.type;
          lastGestureRef.current = gesture.type;
          lastGestureTimeRef.current = now;
          setCurrentGesture(gesture);
          onGestureChange?.(gesture);
          addToGestureHistory(gesture.type);

          const { gestureHistory, gestureRecording } = useWhiteboardStore.getState();
          if (!gestureRecording.isRecording) {
            const matchedBinding = matchGestureSequence(
              gestureHistory,
              gestureBindings
            );
            if (matchedBinding) {
              executeGestureAction(matchedBinding);
            }
          }

          if (gesture.type === 'five-fingers') {
            setSyncPaused(!isSyncPaused);
            onPauseToggle?.();
          }

          if (gesture.type === 'fist') {
            setTool({ currentTool: 'eraser' });
          } else if (gesture.type === 'stroke') {
            setTool({ currentTool: 'stroke' });
          }
        }
      }

      const activeGesture = confirmedGestureRef.current;

      if (activeGesture === 'two-fingers' && canvasRef.current) {
        const currentDistance = getPinchDistance(landmarks);

        if (initialPinchDistanceRef.current === null) {
          initialPinchDistanceRef.current = currentDistance;
        } else if (now - lastZoomTimeRef.current > 50) {
          const zoomRatio = currentDistance / initialPinchDistanceRef.current;
          const position = getGesturePosition(landmarks);

          const canvasRect = canvasRef.current.getBoundingClientRect();
          const centerX = position.x * canvasRect.width + canvasRect.left;
          const centerY = position.y * canvasRect.height + canvasRect.top;

          const newScale = Math.max(0.1, Math.min(5, viewport.scale * zoomRatio));

          const worldCenterX = (centerX - canvasRect.left - viewport.x) / viewport.scale;
          const worldCenterY = (centerY - canvasRect.top - viewport.y) / viewport.scale;

          const newX = centerX - canvasRect.left - worldCenterX * newScale;
          const newY = centerY - canvasRect.top - worldCenterY * newScale;

          setViewport({
            x: newX,
            y: newY,
            scale: newScale,
          });

          onPinchZoom?.(zoomRatio, centerX, centerY);
          initialPinchDistanceRef.current = currentDistance;
          lastZoomTimeRef.current = now;
        }
      } else {
        initialPinchDistanceRef.current = null;
      }

      if (activeGesture === 'fist' && canvasRef.current) {
        const position = getGesturePosition(landmarks);
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const x = position.x * canvasRect.width + canvasRect.left;
        const y = position.y * canvasRect.height + canvasRect.top;

        const worldX = (x - canvasRect.left - viewport.x) / viewport.scale;
        const worldY = (y - canvasRect.top - viewport.y) / viewport.scale;

        onErase?.(worldX, worldY);
      }
    },
    [
      setCurrentGesture,
      viewport,
      setViewport,
      setTool,
      setSyncPaused,
      isSyncPaused,
      onGestureChange,
      onPinchZoom,
      onErase,
      onPauseToggle,
      validateGesture,
      executeGestureAction,
      addToGestureHistory,
      gestureBindings,
    ]
  );

  const startRecognition = useCallback(async () => {
    if (!videoRef.current) return;

    try {
      const hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: MIN_CONFIDENCE_THRESHOLD,
        minTrackingConfidence: 0.75,
      });

      hands.onResults(handleResults);
      handsRef.current = hands;

      const camera = new Camera(videoRef.current, {
        onFrame: async () => {
          if (handsRef.current && videoRef.current) {
            await handsRef.current.send({ image: videoRef.current });
          }
        },
        width: 640,
        height: 480,
      });

      await camera.start();
      cameraRef.current = camera;
    } catch (error) {
      console.error('Failed to start gesture recognition:', error);
    }
  }, [videoRef, handleResults]);

  const stopRecognition = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop();
      cameraRef.current = null;
    }
    if (handsRef.current) {
      handsRef.current.close();
      handsRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRecognition();
    };
  }, [stopRecognition]);

  return {
    startRecognition,
    stopRecognition,
  };
}
