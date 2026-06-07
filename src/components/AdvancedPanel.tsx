import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Search, Wifi, WifiOff, Trash2, Circle, Check, X, Settings, Download, Upload } from 'lucide-react';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';
import { searchSimilarElements } from '@/utils/vectorSearch';
import { offlineSyncManager } from '@/utils/offlineSync';
import { getGestureEmoji, getActionEmoji, getActionName, getGestureName } from '@/utils/gestureSequenceMatcher';
import type { CustomGestureBinding, SearchResult, OfflineState } from '@/../shared/types';

export const AdvancedPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'gestures' | 'search' | 'offline'>('gestures');
  const [bindingName, setBindingName] = useState('');
  const [selectedAction, setSelectedAction] = useState<CustomGestureBinding['action']>('clear');
  const [searchThreshold, setSearchThreshold] = useState(0.7);
  const [offlineState, setOfflineState] = useState<OfflineState>(offlineSyncManager.getState());

  const {
    gestureBindings,
    gestureRecording,
    searchResults,
    elements,
    searchQuery,
    isSearching,
    addGestureBinding,
    removeGestureBinding,
    startGestureRecording,
    stopGestureRecording,
    cancelGestureRecording,
    setSearchResults,
    setSearchQuery,
    setIsSearching,
    clearSearch,
    currentStroke,
    finishDrawing,
  } = useWhiteboardStore();

  useEffect(() => {
    const unsubscribe = offlineSyncManager.subscribe((state) => {
      setOfflineState(state);
    });
    return unsubscribe;
  }, []);

  const handleStartRecording = () => {
    startGestureRecording();
    setBindingName('');
  };

  const handleStopRecording = () => {
    const recorded = stopGestureRecording();
    if (recorded.length > 0 && bindingName.trim()) {
      addGestureBinding({
        name: bindingName.trim(),
        gestureSequence: recorded,
        action: selectedAction,
        userId: useWhiteboardStore.getState().currentUser?.id || 'unknown',
      });
    }
  };

  const handleSearchSimilar = () => {
    if (currentStroke && currentStroke.points.length > 2) {
      setIsSearching(true);
      const results = searchSimilarElements(currentStroke, elements, searchThreshold, 5);
      setSearchResults(results);
      setSearchQuery(currentStroke);
      setIsSearching(false);
    }
  };

  const handleForceSync = () => {
    offlineSyncManager.trySync();
  };

  const formatTime = (timestamp: number | null) => {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleTimeString();
  };

  const getSyncProgress = () => {
    if (offlineState.pendingOperations.length === 0) return 0;
    const syncedCount = offlineState.pendingOperations.filter((op) => op.synced).length;
    return Math.min(100, (syncedCount / offlineState.pendingOperations.length) * 100);
  };

  return (
    <div className="fixed right-4 top-1/2 -translate-y-1/2 z-20">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="glass-button p-3 mb-2 w-full justify-center"
      >
        <Settings size={20} className={isOpen ? 'text-primary rotate-90 transition-transform' : ''} />
      </button>

      {isOpen && (
        <div className="glass-panel w-80 max-h-[70vh] overflow-y-auto">
          <div className="flex gap-1 mb-4">
            {(['gestures', 'search', 'offline'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-mono transition-all ${
                  activeTab === tab
                    ? 'bg-primary/20 text-primary border border-primary/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab === 'gestures' ? '🎬 手势' : tab === 'search' ? '🔍 搜索' : '📡 离线'}
              </button>
            ))}
          </div>

          {activeTab === 'gestures' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-surface/30 border border-surface-border">
                <h3 className="font-display font-semibold mb-2 text-sm">录制新手势</h3>

                {!gestureRecording.isRecording ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={bindingName}
                      onChange={(e) => setBindingName(e.target.value)}
                      placeholder="手势名称"
                      className="input-glass w-full text-sm"
                    />
                    <select
                      value={selectedAction}
                      onChange={(e) => setSelectedAction(e.target.value as CustomGestureBinding['action'])}
                      className="input-glass w-full text-sm"
                    >
                      <option value="clear">🗑️ 清屏</option>
                      <option value="undo">↩️ 撤销</option>
                      <option value="redo">↪️ 重做</option>
                    </select>
                    <button
                      onClick={handleStartRecording}
                      className="glass-button-primary w-full py-2 text-sm gap-2 justify-center"
                    >
                      <Mic size={16} />
                      开始录制
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-center py-4">
                    <div className="w-16 h-16 rounded-full bg-red-500/20 border-2 border-red-500 flex items-center justify-center animate-pulse">
                      <Circle size={32} className="text-red-500" />
                    </div>
                  </div>
                    <p className="text-center text-sm text-slate-400">
                      正在录制手势序列...
                    </p>
                    <div className="flex justify-center gap-2">
                      {gestureRecording.recordedGestures.map((g, i) => (
                        <span key={i} className="text-2xl">
                          {getGestureEmoji(g)}
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleStopRecording}
                        className="flex-1 glass-button-primary py-2 text-sm gap-2 justify-center"
                      >
                        <Check size={16} />
                        保存
                      </button>
                      <button
                        onClick={cancelGestureRecording}
                        className="flex-1 glass-button py-2 text-sm gap-2 justify-center text-red-400 border-red-500/30"
                      >
                        <X size={16} />
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-display font-semibold mb-2 text-sm">已绑定手势</h3>
                {gestureBindings.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-4">
                    暂无绑定手势
                  </p>
                ) : (
                  <div className="space-y-2">
                    {gestureBindings.map((binding) => (
                      <div
                        key={binding.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-surface/30 border border-surface-border"
                      >
                        <div>
                          <p className="font-semibold text-sm">{binding.name}</p>
                          <div className="flex gap-1 mt-1">
                            {binding.gestureSequence.map((g, i) => (
                              <span key={i} className="text-lg">
                                {getGestureEmoji(g)}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            {getActionEmoji(binding.action)} {getActionName(binding.action)}
                          </p>
                        </div>
                        <button
                          onClick={() => removeGestureBinding(binding.id)}
                          className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'search' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-surface/30 border border-surface-border">
                <h3 className="font-display font-semibold mb-2 text-sm">相似涂鸦搜索</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">
                    相似度阈值: {searchThreshold.toFixed(2)}
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="0.95"
                    step="0.05"
                    value={searchThreshold}
                    onChange={(e) => setSearchThreshold(parseFloat(e.target.value))}
                    className="w-full"
                  />
                  </div>
                  <button
                    onClick={handleSearchSimilar}
                    disabled={!currentStroke || currentStroke.points.length < 3}
                    className="glass-button-primary w-full py-2 text-sm gap-2 justify-center disabled:opacity-50"
                  >
                    <Search size={16} />
                    搜索相似形状
                  </button>
                  <button
                    onClick={clearSearch}
                    className="glass-button w-full py-2 text-sm gap-2 justify-center"
                  >
                    <X size={16} />
                    清除搜索
                  </button>
                </div>
              </div>

              <div>
                <h3 className="font-display font-semibold mb-2 text-sm">
                  搜索结果 ({searchResults.length})
                </h3>
                {searchResults.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-4">
                    {isSearching ? '搜索中...' : '暂无结果'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {searchResults.map((result, index) => (
                      <div
                        key={result.element.id}
                        className="p-3 rounded-xl bg-surface/30 border border-surface-border"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-mono text-xs">
                            #{index + 1}
                          </span>
                          <span
                            className="text-primary font-mono text-xs"
                          >
                            {(result.similarity * 100).toFixed(1)}%
                          </span>
                          </div>
                          <div className="mt-2">
                            <div
                              className="w-full h-2 bg-surface rounded-full overflow-hidden"
                            >
                              <div
                                className="h-full bg-gradient-to-r from-primary to-accent transition-all"
                                style={{ width: `${result.similarity * 100}%` }}
                              />
                            </div>
                          </div>
                          <div className="mt-2 text-xs text-slate-400">
                            <span>点数: {result.element.points.length}</span>
                            <span className="ml-4">
                              比例: {result.featureVector.aspectRatio.toFixed(2)}
                            </span>
                          </div>
                        </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'offline' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-surface/30 border border-surface-border">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-semibold text-sm">连接状态</h3>
                  {offlineState.isOnline ? (
                    <span className="flex items-center gap-1 text-green-400 text-xs">
                      <Wifi size={14} /> 在线
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-red-400 text-xs">
                      <WifiOff size={14} /> 离线
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">待同步操作</span>
                    <span className="font-mono">
                      {offlineState.pendingOperations.length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">最后同步</span>
                    <span className="font-mono">
                      {formatTime(offlineState.lastSyncTime)}
                    </span>
                  </div>
                </div>

                {offlineState.pendingOperations.length > 0 && (
                  <div className="mt-3">
                    <div className="w-full bg-surface rounded-full h-2 mb-2 overflow-hidden">
                      <div
                        className="h-full bg-yellow-500 transition-all"
                        style={{ width: `${getSyncProgress()}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  onClick={handleForceSync}
                  disabled={offlineState.pendingOperations.length === 0}
                  className="glass-button-primary w-full py-2 text-sm gap-2 justify-center mt-3 disabled:opacity-50"
                >
                  <Upload size={16} />
                  立即同步
                </button>
              </div>

              <div className="p-3 rounded-xl bg-surface/30 border border-surface-border">
                <h3 className="font-display font-semibold mb-2 text-sm">本地缓存</h3>
                <p className="text-xs text-slate-400 mb-3">
                  断网时所有操作会自动保存到本地，恢复网络后自动同步。
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const data = JSON.stringify(offlineSyncManager.exportOperations());
                      const blob = new Blob([data], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `whiteboard-backup-${Date.now()}.json`;
                      a.click();
                    }}
                    className="flex-1 glass-button py-2 text-xs gap-1 justify-center"
                  >
                    <Download size={14} />
                    导出
                  </button>
                  <label className="flex-1 glass-button py-2 text-xs gap-1 justify-center cursor-pointer">
                    <Upload size={14} />
                    导入
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            try {
                              const data = JSON.parse(ev.target?.result as string);
                              offlineSyncManager.importOperations(data);
                            } catch (err) {
                              console.error('Import failed:', err);
                            }
                          };
                          reader.readAsText(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {offlineState.pendingOperations.length > 0 && (
                <div>
                  <h3 className="font-display font-semibold mb-2 text-sm">
                    待同步操作
                  </h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {offlineState.pendingOperations.slice(-10).reverse().map((op) => (
                      <div
                        key={op.id}
                        className="p-2 rounded-lg bg-surface/30 border border-surface-border text-xs"
                      >
                        <div className="flex justify-between">
                          <span className="font-mono text-slate-400">
                            {op.type === 'add' ? '➕ 添加' : op.type === 'remove' ? '➖ 删除' : '✏️ 更新'}
                          </span>
                          <span className={op.synced ? 'text-green-400' : 'text-yellow-400'}>
                            {op.synced ? '已同步' : '待同步'}
                          </span>
                        </div>
                        <div className="text-slate-500 mt-1">
                          {new Date(op.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
