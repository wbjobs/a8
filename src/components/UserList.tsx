import React from 'react';
import { Users, Wifi, WifiOff, Copy, LogOut } from 'lucide-react';
import { useWhiteboardStore } from '@/store/useWhiteboardStore';

interface UserListProps {
  roomId: string;
  onLeave?: () => void;
}

export const UserList: React.FC<UserListProps> = ({ roomId, onLeave }) => {
  const { users, currentUser, isSyncPaused } = useWhiteboardStore();

  const copyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
    } catch (error) {
      console.error('Failed to copy room ID:', error);
    }
  };

  const allUsers = currentUser
    ? [currentUser, ...users.filter((u) => u.id !== currentUser.id)]
    : users;

  return (
    <div className="absolute top-6 right-6 flex flex-col gap-4 w-72">
      <div className="glass-panel p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-primary" />
            <span className="font-display font-semibold text-lg">
              {allUsers.length} Online
            </span>
          </div>
          {isSyncPaused && (
            <div className="flex items-center gap-1 text-yellow-400 text-xs font-mono">
              <WifiOff size={14} />
              PAUSED
            </div>
          )}
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {allUsers.map((user, index) => (
            <div
              key={user.id}
              className={`flex items-center gap-3 p-2 rounded-xl transition-all duration-300 ${
                user.id === currentUser?.id
                  ? 'bg-primary/20 border border-primary/30'
                  : 'bg-surface-light/40 hover:bg-surface-light/60'
              }`}
              style={{
                animationDelay: `${index * 50}ms`,
              }}
            >
              <div className="relative">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm"
                  style={{ backgroundColor: user.color }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-background ${
                    user.isConnected ? 'bg-green-500' : 'bg-slate-500'
                  }`}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {user.name}
                  {user.id === currentUser?.id && (
                    <span className="text-xs text-slate-400 ml-2">(you)</span>
                  )}
                </p>
                <p className="text-xs text-slate-400 font-mono">
                  {user.isConnected ? 'Connected' : 'Disconnected'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-panel p-4">
        <div className="flex items-center gap-2 mb-3">
          <Wifi size={18} className="text-green-400" />
          <span className="font-display font-semibold">Room Info</span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Room ID:</span>
            <div className="flex items-center gap-2">
              <code className="font-mono text-primary font-semibold px-2 py-1 bg-surface-light rounded text-sm">
                {roomId}
              </code>
              <button
                onClick={copyRoomId}
                className="glass-button p-2 hover:text-primary transition-colors"
                title="Copy room ID"
              >
                <Copy size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Connection:</span>
            <span className="flex items-center gap-1 text-sm text-green-400">
              <Wifi size={14} />
              Active
            </span>
          </div>
        </div>

        <button
          onClick={onLeave}
          className="w-full mt-4 glass-button flex items-center justify-center gap-2 py-2 text-red-400 hover:bg-red-500/20 hover:border-red-500/50"
        >
          <LogOut size={16} />
          Leave Room
        </button>
      </div>

      <div className="glass-panel p-4">
        <h3 className="font-display font-semibold mb-3">Gesture Controls</h3>
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-red-500/30 flex items-center justify-center">
              <span className="text-red-400">✊</span>
            </div>
            <span className="text-slate-300">Fist - Eraser Mode</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-primary/30 flex items-center justify-center">
              <span className="text-primary">✌️</span>
            </div>
            <span className="text-slate-300">Two Fingers - Zoom</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-accent/30 flex items-center justify-center">
              <span className="text-accent">🖐️</span>
            </div>
            <span className="text-slate-300">Five Fingers - Pause Sync</span>
          </div>
        </div>
      </div>
    </div>
  );
};
