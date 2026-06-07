import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { Plus, LogIn, Sparkles, Hand, Users, Zap, Cloud } from 'lucide-react';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [error, setError] = useState<string | null>(null);

  const userId = localStorage.getItem('userId') || uuidv4();

  React.useEffect(() => {
    localStorage.setItem('userId', userId);
  }, [userId]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !userName.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('http://localhost:3001/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName,
          userId,
          userName,
          password: password || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create room');
      }

      const data = await response.json();
      localStorage.setItem('userName', userName);
      navigate(`/room/${data.roomId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinRoomId.trim() || !userName.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `http://localhost:3001/api/rooms/${joinRoomId.toUpperCase()}/join`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            userName,
            password: password || undefined,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to join room');
      }

      localStorage.setItem('userName', userName);
      navigate(`/room/${joinRoomId.toUpperCase()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join room');
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    {
      icon: <Hand className="text-primary" size={28} />,
      title: 'Gesture Control',
      description: 'Fist to erase, two fingers to zoom, five fingers to pause',
    },
    {
      icon: <Users className="text-accent" size={28} />,
      title: 'Real-time Collaboration',
      description: 'WebRTC-powered multi-user editing with Yjs CRDT',
    },
    {
      icon: <Zap className="text-yellow-400" size={28} />,
      title: 'Semantic Zoom',
      description: 'Intelligent zoom based on content density analysis',
    },
    {
      icon: <Cloud className="text-green-400" size={28} />,
      title: 'Cloud Persistence',
      description: 'Auto-save to S3 with version history',
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-32 w-96 h-96 bg-primary/20 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-accent/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-6xl w-full">
        <div className="text-center mb-16">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center animate-float">
              <Sparkles size={32} className="text-white" />
            </div>
          </div>
          <h1 className="text-6xl font-display font-bold mb-4">
            <span className="gradient-text">AI Whiteboard</span>
          </h1>
          <p className="text-xl text-slate-400 font-mono max-w-2xl mx-auto">
            Gesture-controlled collaborative whiteboard with real-time sync and
            semantic zoom
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-start">
          <div className="glass-panel p-8">
            <div className="flex gap-2 mb-8">
              <button
                onClick={() => setMode('create')}
                className={`flex-1 py-3 px-4 rounded-xl font-display font-semibold transition-all duration-300 ${
                  mode === 'create'
                    ? 'bg-primary text-white shadow-glow-blue'
                    : 'bg-surface/50 text-slate-400 hover:text-white'
                }`}
              >
                <Plus size={18} className="inline mr-2" />
                Create Room
              </button>
              <button
                onClick={() => setMode('join')}
                className={`flex-1 py-3 px-4 rounded-xl font-display font-semibold transition-all duration-300 ${
                  mode === 'join'
                    ? 'bg-accent text-white shadow-glow-purple'
                    : 'bg-surface/50 text-slate-400 hover:text-white'
                }`}
              >
                <LogIn size={18} className="inline mr-2" />
                Join Room
              </button>
            </div>

            <form
              onSubmit={mode === 'create' ? handleCreateRoom : handleJoinRoom}
              className="space-y-5"
            >
              <div>
                <label className="block text-sm font-mono text-slate-400 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name"
                  className="input-glass w-full font-mono"
                  maxLength={20}
                />
              </div>

              {mode === 'create' ? (
                <div>
                  <label className="block text-sm font-mono text-slate-400 mb-2">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="My Awesome Whiteboard"
                    className="input-glass w-full font-mono"
                    maxLength={50}
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-mono text-slate-400 mb-2">
                    Room ID
                  </label>
                  <input
                    type="text"
                    value={joinRoomId}
                    onChange={(e) =>
                      setJoinRoomId(e.target.value.toUpperCase())
                    }
                    placeholder="ABC12345"
                    className="input-glass w-full font-mono text-center tracking-widest"
                    maxLength={8}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-mono text-slate-400 mb-2">
                  Password <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-glass w-full font-mono"
                  maxLength={20}
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 text-sm font-mono">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full py-4 rounded-xl font-display font-bold text-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed ${
                  mode === 'create'
                    ? 'bg-gradient-to-r from-primary to-primary/80 hover:shadow-glow-blue'
                    : 'bg-gradient-to-r from-accent to-accent/80 hover:shadow-glow-purple'
                }`}
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {mode === 'create' ? 'Creating...' : 'Joining...'}
                  </span>
                ) : mode === 'create' ? (
                  'Create Room'
                ) : (
                  'Join Room'
                )}
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-display font-bold text-center mb-8">
              Powerful Features
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {features.map((feature, index) => (
                <div
                  key={index}
                  className="glass-panel p-5 transition-all duration-300 hover:scale-105 hover:border-primary/30"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="mb-3">{feature.icon}</div>
                  <h3 className="font-display font-semibold mb-1">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-400">{feature.description}</p>
                </div>
              ))}
            </div>

            <div className="glass-panel p-6 border-dashed">
              <h3 className="font-display font-semibold mb-3 text-center">
                Quick Gesture Guide
              </h3>
              <div className="flex justify-around text-center">
                <div>
                  <div className="text-4xl mb-2">✊</div>
                  <span className="text-xs text-slate-400 font-mono">Erase</span>
                </div>
                <div>
                  <div className="text-4xl mb-2">✌️</div>
                  <span className="text-xs text-slate-400 font-mono">Zoom</span>
                </div>
                <div>
                  <div className="text-4xl mb-2">🖐️</div>
                  <span className="text-xs text-slate-400 font-mono">Pause</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-16 text-center">
          <p className="text-slate-500 text-sm font-mono">
            Built with React, MediaPipe, WebRTC, Yjs, and AWS S3
          </p>
        </div>
      </div>
    </div>
  );
};
