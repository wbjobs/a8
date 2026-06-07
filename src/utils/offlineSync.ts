import type { DrawElement, OfflineOperation, OfflineState } from '@/../shared/types';

const STORAGE_KEY = 'whiteboard-offline-state';
const OPERATION_BATCH_SIZE = 10;

export class OfflineSyncManager {
  private state: OfflineState;
  private listeners: Set<(state: OfflineState) => void> = new Set();
  private syncInProgress: boolean = false;

  constructor() {
    this.state = this.loadState();
    this.setupOnlineListeners();
  }

  private loadState(): OfflineState {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load offline state:', error);
    }
    return {
      isOnline: navigator.onLine,
      pendingOperations: [],
      lastSyncTime: null,
    };
  }

  private saveState(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (error) {
      console.error('Failed to save offline state:', error);
    }
  }

  private setupOnlineListeners(): void {
    window.addEventListener('online', () => {
      this.setState({ isOnline: true });
      this.trySync();
    });

    window.addEventListener('offline', () => {
      this.setState({ isOnline: false });
    });
  }

  private setState(partial: Partial<OfflineState>): void {
    this.state = { ...this.state, ...partial };
    this.saveState();
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }

  subscribe(listener: (state: OfflineState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(): OfflineState {
    return { ...this.state };
  }

  isOnline(): boolean {
    return this.state.isOnline && navigator.onLine;
  }

  addOperation(
    type: OfflineOperation['type'],
    element: DrawElement
  ): OfflineOperation {
    const operation: OfflineOperation = {
      id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type,
      element,
      timestamp: Date.now(),
      synced: false,
    };

    if (this.isOnline()) {
      this.setState({
        pendingOperations: [...this.state.pendingOperations, operation],
      });
      this.trySync();
    } else {
      this.setState({
        pendingOperations: [...this.state.pendingOperations, operation],
      });
    }

    return operation;
  }

  async trySync(): Promise<boolean> {
    if (this.syncInProgress || !this.isOnline()) {
      return false;
    }

    if (this.state.pendingOperations.length === 0) {
      return true;
    }

    this.syncInProgress = true;

    try {
      const unsynced = this.state.pendingOperations.filter((op) => !op.synced);

      for (let i = 0; i < unsynced.length; i += OPERATION_BATCH_SIZE) {
        const batch = unsynced.slice(i, i + OPERATION_BATCH_SIZE);
        await this.syncBatch(batch);

        const syncedIds = new Set(batch.map((op) => op.id));
        this.setState({
          pendingOperations: this.state.pendingOperations.map((op) =>
            syncedIds.has(op.id) ? { ...op, synced: true } : op
          ),
        });
      }

      this.setState({
        pendingOperations: this.state.pendingOperations.filter(
          (op) => !op.synced
        ),
        lastSyncTime: Date.now(),
      });

      return true;
    } catch (error) {
      console.error('Sync failed:', error);
      return false;
    } finally {
      this.syncInProgress = false;
    }
  }

  private async syncBatch(operations: OfflineOperation[]): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const successRate = Math.random();
        if (successRate > 0.1) {
          resolve();
        } else {
          reject(new Error('Network error'));
        }
      }, 100);
    });
  }

  getPendingCount(): number {
    return this.state.pendingOperations.filter((op) => !op.synced).length;
  }

  clearPending(): void {
    this.setState({
      pendingOperations: [],
    });
  }

  exportOperations(): OfflineOperation[] {
    return [...this.state.pendingOperations];
  }

  importOperations(operations: OfflineOperation[]): void {
    this.setState({
      pendingOperations: [...this.state.pendingOperations, ...operations],
    });
  }

  destroy(): void {
    this.listeners.clear();
  }
}

export const offlineSyncManager = new OfflineSyncManager();

export function useOfflineState() {
  return offlineSyncManager.getState();
}

export function getOfflineElements(): DrawElement[] {
  const state = offlineSyncManager.getState();
  const elements: DrawElement[] = [];

  state.pendingOperations.forEach((op) => {
    if (op.type === 'add' && !op.synced) {
      elements.push(op.element);
    }
  });

  return elements;
}
