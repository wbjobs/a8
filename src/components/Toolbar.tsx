import React from 'react';
import {
  Pencil,
  Eraser,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Type,
  Undo2,
  Redo2,
  Trash2,
  Download,
  Hand,
} from 'lucide-react';
import { useWhiteboardStore, DEFAULT_COLORS } from '@/store/useWhiteboardStore';
import type { DrawElementType } from '@/../shared/types';

interface ToolbarProps {
  onExport?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onClear?: () => void;
}

const TOOLS: { id: DrawElementType; icon: React.ReactNode; label: string }[] = [
  { id: 'stroke', icon: <Pencil size={20} />, label: 'Pen' },
  { id: 'eraser', icon: <Eraser size={20} />, label: 'Eraser' },
  { id: 'shape', icon: <Square size={20} />, label: 'Rectangle' },
];

const SHAPE_TYPES: {
  id: 'rectangle' | 'circle' | 'line' | 'arrow';
  icon: React.ReactNode;
  label: string;
}[] = [
  { id: 'rectangle', icon: <Square size={18} />, label: 'Rectangle' },
  { id: 'circle', icon: <Circle size={18} />, label: 'Circle' },
  { id: 'line', icon: <Minus size={18} />, label: 'Line' },
  { id: 'arrow', icon: <ArrowRight size={18} />, label: 'Arrow' },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  onExport,
  onUndo,
  onRedo,
  onClear,
}) => {
  const {
    tool,
    setTool,
    undo,
    redo,
    clearCanvas,
    isSyncPaused,
  } = useWhiteboardStore();

  const handleToolSelect = (toolType: DrawElementType) => {
    setTool({ currentTool: toolType });
  };

  const handleColorSelect = (color: string) => {
    setTool({ color });
  };

  const handleSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTool({ brushSize: parseInt(e.target.value, 10) });
  };

  const handleShapeSelect = (shapeType: 'rectangle' | 'circle' | 'line' | 'arrow') => {
    setTool({ currentTool: 'shape', shapeType });
  };

  return (
    <div className="absolute top-6 left-6 flex flex-col gap-4">
      <div className="glass-panel p-3 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              onClick={() => handleToolSelect(t.id)}
              className={`glass-button p-3 flex items-center justify-center transition-all duration-300 ${
                tool.currentTool === t.id
                  ? 'bg-primary/30 border-primary/60 shadow-glow-blue'
                  : ''
              }`}
              title={t.label}
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="h-px bg-surface-border" />

        {tool.currentTool === 'shape' && (
          <>
            <div className="flex flex-col gap-1">
              {SHAPE_TYPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleShapeSelect(s.id)}
                  className={`glass-button p-2 flex items-center justify-center transition-all duration-300 ${
                    tool.shapeType === s.id
                      ? 'bg-accent/30 border-accent/60 shadow-glow-purple'
                      : ''
                  }`}
                  title={s.label}
                >
                  {s.icon}
                </button>
              ))}
            </div>
            <div className="h-px bg-surface-border" />
          </>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-xs text-slate-400 font-mono text-center">Color</span>
          <div className="flex flex-col gap-2">
            {DEFAULT_COLORS.map((color) => (
              <button
                key={color}
                onClick={() => handleColorSelect(color)}
                className={`w-8 h-8 rounded-full transition-all duration-300 hover:scale-110 ${
                  tool.color === color
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-background'
                    : ''
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>

        <div className="h-px bg-surface-border" />

        <div className="flex flex-col gap-2 px-1">
          <span className="text-xs text-slate-400 font-mono text-center">
            Size: {tool.brushSize}px
          </span>
          <input
            type="range"
            min="1"
            max="50"
            value={tool.brushSize}
            onChange={handleSizeChange}
            className="w-full h-20 appearance-none bg-transparent cursor-pointer"
            style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
          />
        </div>
      </div>

      <div className="glass-panel p-3 flex flex-col gap-2">
        <button
          onClick={onUndo || undo}
          className="glass-button p-3 flex items-center justify-center"
          title="Undo"
        >
          <Undo2 size={20} />
        </button>
        <button
          onClick={onRedo || redo}
          className="glass-button p-3 flex items-center justify-center"
          title="Redo"
        >
          <Redo2 size={20} />
        </button>
        <button
          onClick={onClear || clearCanvas}
          className="glass-button p-3 flex items-center justify-center text-red-400 hover:bg-red-500/20 hover:border-red-500/50"
          title="Clear"
        >
          <Trash2 size={20} />
        </button>
        <button
          onClick={onExport}
          className="glass-button p-3 flex items-center justify-center"
          title="Export"
        >
          <Download size={20} />
        </button>
      </div>

      <div
        className={`glass-panel p-3 flex flex-col items-center gap-2 ${
          isSyncPaused ? 'border-yellow-500/50' : ''
        }`}
      >
        <Hand
          size={20}
          className={isSyncPaused ? 'text-yellow-400' : 'text-slate-400'}
        />
        <span className="text-[10px] font-mono text-slate-400 text-center leading-tight">
          {isSyncPaused ? 'Sync' : 'Gesture'}
          <br />
          {isSyncPaused ? 'Paused' : 'Ready'}
        </span>
      </div>
    </div>
  );
};
