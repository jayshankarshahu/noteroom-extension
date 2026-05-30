import { WebrtcProvider } from 'y-webrtc';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import type { ICollabProvider } from './ICollabProvider';

/**
 * WebRTC collaboration provider using y-webrtc.
 * Primary transport — direct peer-to-peer after signaling handshake.
 */
export class WebRTCCollabProvider implements ICollabProvider {
  private provider: WebrtcProvider | null = null;
  private statusCallbacks: ((status: 'connecting' | 'connected' | 'disconnected') => void)[] = [];
  private peersCallbacks: ((count: number) => void)[] = [];

  async connect(ydoc: Y.Doc, noteId: string, awareness: Awareness): Promise<void> {
    const signalingUrl = import.meta.env.VITE_SIGNALING_SERVER_URL || 'ws://localhost:4444';

    this.provider = new WebrtcProvider(noteId, ydoc, {
      signaling: [signalingUrl],
      awareness,
    });

    // Notify connecting status
    this.notifyStatus('connecting');

    // Listen for peer changes
    this.provider.on('peers', (event: { webrtcPeers: string[]; bcPeers: string[] }) => {
      const count = (event.webrtcPeers?.length || 0) + (event.bcPeers?.length || 0);
      this.notifyPeers(count);
      this.notifyStatus(count > 0 ? 'connected' : 'connecting');
    });

    // Listen for sync status
    this.provider.on('synced', (event: { synced: boolean }) => {
      if (event.synced) {
        this.notifyStatus('connected');
      }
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
