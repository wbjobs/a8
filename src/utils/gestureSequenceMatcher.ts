import type { GestureType, CustomGestureBinding } from '@/../shared/types';

const GESTURE_SEQUENCE_TIMEOUT = 3000;

export function matchGestureSequence(
  gestureHistory: { type: GestureType; timestamp: number }[],
  bindings: CustomGestureBinding[]
): CustomGestureBinding | null {
  const now = Date.now();
  const recentGestures = gestureHistory.filter(
    (g) => now - g.timestamp < GESTURE_SEQUENCE_TIMEOUT
  );

  if (recentGestures.length === 0) return null;

  for (const binding of bindings) {
    if (binding.gestureSequence.length === 0) continue;
    if (recentGestures.length < binding.gestureSequence.length) continue;

    const recentSequence = recentGestures.slice(-binding.gestureSequence.length);
    const isMatch = binding.gestureSequence.every(
      (gesture, index) => recentSequence[index].type === gesture
    );

    if (isMatch) {
      const sequenceDuration =
        recentSequence[recentSequence.length - 1].timestamp -
        recentSequence[0].timestamp;
      if (sequenceDuration < GESTURE_SEQUENCE_TIMEOUT) {
        return binding;
      }
    }
  }

  return null;
}

export function isSameSequence(
  seq1: GestureType[],
  seq2: GestureType[]
): boolean {
  if (seq1.length !== seq2.length) return false;
  return seq1.every((g, i) => g === seq2[i]);
}

export function getGestureEmoji(type: GestureType): string {
  const emojiMap: Record<GestureType, string> = {
    fist: '✊',
    'two-fingers': '✌️',
    'five-fingers': '🖐️',
    stroke: '✏️',
    none: '❓',
  };
  return emojiMap[type] || '❓';
}

export function getGestureName(type: GestureType): string {
  const nameMap: Record<GestureType, string> = {
    fist: '握拳',
    'two-fingers': '两指',
    'five-fingers': '五指',
    stroke: '绘画',
    none: '无',
  };
  return nameMap[type] || '未知';
}

export function getActionEmoji(
  action: CustomGestureBinding['action']
): string {
  const emojiMap: Record<CustomGestureBinding['action'], string> = {
    clear: '🗑️',
    undo: '↩️',
    redo: '↪️',
    save: '💾',
    export: '📤',
  };
  return emojiMap[action] || '⚡';
}

export function getActionName(
  action: CustomGestureBinding['action']
): string {
  const nameMap: Record<CustomGestureBinding['action'], string> = {
    clear: '清屏',
    undo: '撤销',
    redo: '重做',
    save: '保存',
    export: '导出',
  };
  return nameMap[action] || '未知操作';
}
