export interface Note {
  id: string;           // UUID v4 — also the Yjs document room name
  title: string;        // Derived from first line of content, auto-updated
  content: string;      // Serialized Yjs XML fragment (stored as base64)
  createdAt: number;    // Unix timestamp ms
  updatedAt: number;    // Unix timestamp ms
  isShared: boolean;    // Whether this note has ever been in a collab session
  hasCustomTitle?: boolean; // Whether the user has manually edited the title
}

export interface UserProfile {
  name: string;         // Display name, entered once, stored locally
  color: string;        // Auto-assigned from a palette, for cursor presence
}

export interface CollabSession {
  noteId: string;       // The note being collaborated on
  roomKey: string;      // Human-readable key (e.g. "tide-orange-7")
  connectedUsers: ConnectedUser[];
}

export interface ConnectedUser {
  clientId: number;     // Yjs awareness clientID
  name: string;
  color: string;
  cursor: { anchor: number; head: number } | null;
}

export interface RoomKeyEntry {
  roomKey: string;      // "tide-orange-7"
  noteId: string;       // UUID
  createdAt: number;
}

export interface AppSettings {
  theme: 'dark';
  sidebarOpen: boolean;
}
