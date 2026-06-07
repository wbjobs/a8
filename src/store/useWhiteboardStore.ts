import { create } from 'zustand';
import type {
  DrawElement,
  User,
  Viewport,
  GestureResult,
  DrawElementType,
} from '@/../shared/types';
import { v4 as uuidv4 } from 'uuid';

interface ToolState {
  currentTool: DrawElementType;
  color: string;
  brushSize: number;
  shapeType?: 'rectangle' | 'circle' | 'line' | 'arrow';
}

interface WhiteboardState {
  roomId: string | null;
  currentUser: User | null;
  users: User[];
  elements: DrawElement[];
  viewport: Viewport;
  tool: ToolState;
  isSyncPaused: boolean;
  currentGesture: GestureResult | null;
  isDrawing: boolean;
  currentStroke: DrawElement | null;
  undoStack: DrawElement[][];
  redoStack: DrawElement[][];

  setRoomId: (roomId: string) => void;
  setCurrentUser: (user: User) => void;
  addUser: (user: User) => void;
  removeUser: (userId: string) => void;
  updateUserCursor: (userId: string, x: number, y: number) => void;

  setElements: (elements: DrawElement[]) => void;
  addElement: (element: DrawElement) => void;
  removeElement: (elementId: string) => void;
  updateElement: (elementId: string, updates: Partial<DrawElement>) => void;

  startDrawing: (x: number, y: number) => void;
  continueDrawing: (x: number, y: number) => void;
  finishDrawing: () => void;

  setViewport: (viewport: Partial<Viewport>) => void;
  setTool: (tool: Partial<ToolState>) => void;
  setSyncPaused: (paused: boolean) => void;
  setCurrentGesture: (gesture: GestureResult | null) => void;

  undo: () => void;
  redo: () => void;
  clearCanvas: () => void;

  generateId: () => string;
}

const DEFAULT_COLORS = [
  '#3B82F6',
  '#EF4444',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#FFFFFF',
];

export const useWhiteboardStore = create<WhiteboardState>((set, get) => ({
  roomId: null,
  currentUser: null,
  users: [],
  elements: [],
  viewport: { x: 0, y: 0, scale: 1 },
  tool: {
    currentTool: 'stroke',
    color: DEFAULT_COLORS[0],
    brushSize: 3,
  },
  isSyncPaused: false,
  currentGesture: null,
  isDrawing: false,
  currentStroke: null,
  undoStack: [],
  redoStack: [],

  setRoomId: (roomId) => set({ roomId }),

  setCurrentUser: (user) => set({ currentUser: user }),

  addUser: (user) =>
    set((state) => {
      if (state.users.find((u) => u.id === user.id)) {
        return {
          users: state.users.map((u) => (u.id === user.id ? user : u)),
        };
      }
      return { users: [...state.users, user] };
    }),

  removeUser: (userId) =>
    set((state) => ({
      users: state.users.filter((u) => u.id !== userId),
    })),

  updateUserCursor: (userId, x, y) =>
    set((state) => ({
      users: state.users.map((u) =>
        u.id === userId ? { ...u, cursor: { x, y } } : u
      ),
    })),

  setElements: (elements) => set({ elements }),

  addElement: (element) =>
    set((state) => ({
      elements: [...state.elements, element],
    })),

  removeElement: (elementId) =>
    set((state) => ({
      elements: state.elements.filter((e) => e.id !== elementId),
    })),

  updateElement: (elementId, updates) =>
    set((state) => ({
      elements: state.elements.map((e) =>
        e.id === elementId ? { ...e, ...updates } : e
      ),
    })),

  startDrawing: (x, y) => {
    const { tool, currentUser } = get();
    if (!currentUser) return;

    const newElement: DrawElement = {
      id: uuidv4(),
      type: tool.currentTool,
      points: [{ x, y }],
      color: tool.color,
      width: tool.brushSize,
      userId: currentUser.id,
      timestamp: Date.now(),
      shapeType: tool.shapeType,
    };

    set({
      isDrawing: true,
      currentStroke: newElement,
    });
  },

  continueDrawing: (x, y) => {
    const { isDrawing, currentStroke } = get();
    if (!isDrawing || !currentStroke) return;

    const lastPoint = currentStroke.points[currentStroke.points.length - 1];
    const distance = Math.hypot(x - lastPoint.x, y - lastPoint.y);

    if (distance > 2) {
      set((state) => ({
        currentStroke: state.currentStroke
          ? {
              ...state.currentStroke,
              points: [...state.currentStroke.points, { x, y }],
            }
          : null,
      }));
    }
  },

  finishDrawing: () => {
    const { currentStroke } = get();
    if (!currentStroke) return;

    set((state) => {
      const newElements = [...state.elements, currentStroke];
      return {
        isDrawing: false,
        currentStroke: null,
        elements: newElements,
        undoStack: [...state.undoStack, state.elements],
        redoStack: [],
      };
    });
  },

  setViewport: (viewport) =>
    set((state) => ({
      viewport: { ...state.viewport, ...viewport },
    })),

  setTool: (tool) =>
    set((state) => ({
      tool: { ...state.tool, ...tool },
    })),

  setSyncPaused: (isSyncPaused) => set({ isSyncPaused }),

  setCurrentGesture: (currentGesture) => set({ currentGesture }),

  undo: () =>
    set((state) => {
      if (state.undoStack.length === 0) return state;

      const newUndoStack = [...state.undoStack];
      const previousElements = newUndoStack.pop()!;

      return {
        elements: previousElements,
        undoStack: newUndoStack,
        redoStack: [...state.redoStack, state.elements],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.redoStack.length === 0) return state;

      const newRedoStack = [...state.redoStack];
      const nextElements = newRedoStack.pop()!;

      return {
        elements: nextElements,
        redoStack: newRedoStack,
        undoStack: [...state.undoStack, state.elements],
      };
    }),

  clearCanvas: () =>
    set((state) => ({
      elements: [],
      undoStack: [...state.undoStack, state.elements],
      redoStack: [],
    })),

  generateId: () => uuidv4(),
}));

export { DEFAULT_COLORS };
