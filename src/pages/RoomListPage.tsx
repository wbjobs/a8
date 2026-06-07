import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { ArrowLeft, Users, Clock, Lock, Unlock, Plus } from 'lucide-react';
import type { Room } from '../../shared/types';

export const RoomListPage: React.FC = () => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = localStorage.getItem('userId') || uuidv4();

  useEffect(() => {
    localStorage.setItem('userId', userId);
  }, [userId]);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const response = await fetch('http://localhost:3001/api/rooms');
        if (!response.ok) {
          throw new Error('Failed to fetch rooms');
        }
        const data = await response.json();
        setRooms(data.rooms || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load rooms');
      } finally {
        setIsLoading(false);
      }
    };

    fetchRooms();
  }, []);

  const handleJoinRoom = (room: Room) => {
    const userName = localStorage.getItem('userName') || 'Anonymous';
    if (!userName || userName === 'Anonymous') {
      navigate('/');
      return;
    }

    if (room.hasPassword) {
      const password = prompt('Enter room password:');
      if (password === null) return;

      fetch(`http://localhost:3001/api/rooms/${room.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, userName, password }),
      })
        .then((res) => {
          if (res.ok) {
            navigate(`/room/${room.id}`);
          } else {
            alert('Wrong password');
          }
        })
        .catch(() => alert('Failed to join room'));
    } else {
      navigate(`/room/${room.id}`);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate('/')}
            className="glass-button flex items-center gap-2 px-4 py-2"
          >
            <ArrowLeft size={18} />
            <span className="font-mono">Back</span>
          </button>
          <h1 className="text-3xl font-display font-bold">
            <span className="gradient-text">Active Rooms</span>
          </h1>
          <button
            onClick={() => navigate('/')}
            className="glass-button-primary flex items-center gap-2 px-4 py-2"
          >
            <Plus size={18} />
            <span className="font-mono">New Room</span>
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-16">
            <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-400 font-mono">Loading rooms...</p>
          </div>
        ) : error ? (
          <div className="glass-panel p-8 text-center">
            <p className="text-red-400 font-mono mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="glass-button-primary px-6 py-2 font-mono"
            >
              Retry
            </button>
          </div>
        ) : rooms.length === 0 ? (
          <div className="glass-panel p-16 text-center">
            <div className="text-6xl mb-4">🎨</div>
            <h2 className="text-2xl font-display font-bold mb-2">
              No Active Rooms
            </h2>
            <p className="text-slate-400 font-mono mb-6">
              Be the first to create a collaborative whiteboard room!
            </p>
            <button
              onClick={() => navigate('/')}
              className="glass-button-primary px-8 py-3 font-display font-semibold"
            >
              Create Your First Room
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="glass-panel p-6 transition-all duration-300 hover:scale-105 hover:border-primary/30 cursor-pointer"
                onClick={() => handleJoinRoom(room)}
              >
                <div className="flex items-start justify-between mb-4">
                  <h3 className="font-display font-semibold text-lg truncate flex-1 pr-2">
                    {room.name}
                  </h3>
                  {room.hasPassword ? (
                    <Lock size={18} className="text-yellow-400 flex-shrink-0" />
                  ) : (
                    <Unlock size={18} className="text-green-400 flex-shrink-0" />
                  )}
                </div>

                <div className="flex items-center gap-4 text-sm text-slate-400 mb-4">
                  <div className="flex items-center gap-1">
                    <Users size={14} />
                    <span className="font-mono">{room.users.length}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock size={14} />
                    <span className="font-mono">
                      {formatDate(room.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <code className="text-xs text-slate-500 bg-surface/50 px-2 py-1 rounded">
                    {room.id}
                  </code>
                  <span className="text-primary font-mono text-sm">
                    Join →
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
