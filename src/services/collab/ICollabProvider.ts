import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';

/**
 * Extensibility contract for collaboration transport providers.
 * Every transport implementation must satisfy this interface.
 * Switching from WebRTC to WebSocket = swapping the class passed to CollabManager.
 */
export interface ICollabProvider {
  /** Connect to the room with the given noteId as the Yjs document name */
  connect(ydoc: Y.Doc, noteId: string, awareness: Awareness): Promise<void>;

  /** Disconnect and clean up all resources */
  disconnect(): void;

  /** Subscribe to connection state changes */
  onStatusChange(callback: (status: 'connecting' | 'connected' | 'disconnected') => void): void;

  /** Subscribe to peer count changes */
  onPeersChange(callback: (count: number) => void): void;
}
