import * as Y from 'yjs';
import { Awareness } from 'y-protocols/awareness';
import type { UserProfile } from '../../types';
import type { ICollabProvider } from './ICollabProvider';
import { WebRTCCollabProvider } from './WebRTCProvider';
import { WebSocketCollabProvider } from './WebSocketProvider';

/**
 * CollabManager — manages the Yjs document, awareness, and transport provider
 * for a single collaboration session.
 * 
 * Critical: One Y.Doc per active note. When switching notes, destroy the old
 * CollabManager and create a new one. Never reuse a Y.Doc across different notes.
 */
export class CollabManager {
  private provider: ICollabProvider;
  private ydoc: Y.Doc;
  private awareness: Awareness;

  constructor(
    providerType: 'webrtc' | 'websocket' = 'webrtc',
    userProfile: UserProfile
  ) {
    this.ydoc = new Y.Doc();
    this.awareness = new Awareness(this.ydoc);

    // Set local user presence
    this.awareness.setLocalStateField('user', {
      name: userProfile.name,
      color: userProfile.color,
      cursor: null,
    });

    this.provider = providerType === 'webrtc'
      ? new WebRTCCollabProvider()
      : new WebSocketCollabProvider();
  }

  async joinRoom(noteId: string): Promise<Y.Doc> {
    await this.provider.connect(this.ydoc, noteId, this.awareness);
    return this.ydoc;
  }

  getAwareness(): Awareness {
    return this.awareness;
  }

  getYDoc(): Y.Doc {
    return this.ydoc;
  }

  getProvider(): ICollabProvider {
    return this.provider;
  }

  onStatusChange(callback: (status: 'connecting' | 'connected' | 'disconnected') => void): void {
    this.provider.onStatusChange(callback);
  }

  onPeersChange(callback: (count: number) => void): void {
    this.provider.onPeersChange(callback);
  }

  destroy(): void {
    this.provider.disconnect();
    this.awareness.destroy();
    this.ydoc.destroy();
  }
}
