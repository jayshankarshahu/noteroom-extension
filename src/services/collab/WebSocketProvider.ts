import { WebsocketProvider } from 'y-websocket';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import type { ICollabProvider } from './ICollabProvider';

/**
 * WebSocket collaboration provider using y-websocket.
 * Used as fallback when WebRTC fails (strict NAT, corporate firewalls).
 */
export class WebSocketCollabProvider implements ICollabProvider {
  private provider: WebsocketProvider | null = null;
  private statusCallbacks: ((status: 'connecting' | 'connected' | 'disconnected') => void)[] = [];
  private peersCallbacks: ((count: number) => void)[] = [];

  async connect(ydoc: Y.Doc, noteId: string, awareness: Awareness): Promise<void> {
    const wsUrl = import.meta.env.VITE_WEBSOCKET_SERVER_URL || import.meta.env.VITE_SIGNALING_SERVER_URL || 'ws://localhost:4444';

    this.provider = new WebsocketProvider(
      wsUrl,
      noteId,   // Room name = noteId UUID
      ydoc,
      { awareness }
    );

    // Notify connecting status
    this.notifyStatus('connecting');

    // Listen for status changes
    this.provider.on('status', (event: { status: string }) => {
      if (event.status === 'connected') {
        this.notifyStatus('connected');
      } else if (event.status === 'disconnected') {
        this.notifyStatus('disconnected');
      } else {
        this.notifyStatus('connecting');
      }
    });

    // Listen for sync
    this.provider.on('sync', (synced: boolean) => {
      if (synced) {
        this.notifyStatus('connected');
      }
    });

    // Track peers via awareness
    awareness.on('change', () => {
      const states = awareness.getStates();
      // Subtract 1 for self
      const peerCount = Math.max(0, states.size - 1);
      this.notifyPeers(peerCount);
    });
  }

  disconnect(): void {
    this.provider?.destroy();
    this.provider = null;
    this.notifyStatus('disconnected');
    this.notifyPeers(0);
  }

  onStatusChange(callback: (status: 'connecting' | 'connected' | 'disconnected') => void): void {
    this.statusCallbacks.push(callback);
  }

  onPeersChange(callback: (count: number) => void): void {
    this.peersCallbacks.push(callback);
  }

  private notifyStatus(status: 'connecting' | 'connected' | 'disconnected'): void {
    for (const cb of this.statusCallbacks) {
      cb(status);
    }
  }

  private notifyPeers(count: number): void {
    for (const cb of this.peersCallbacks) {
      cb(count);
    }
  }
}
