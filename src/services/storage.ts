import type { Note, UserProfile, RoomKeyEntry } from '../types';

/**
 * Storage Service — abstracts all chrome.storage.local access.
 * Never call chrome.storage directly from components.
 * 
 * Storage schema:
 *   notesMeta         → Omit<Note, 'content'>[]  (always loaded)
 *   noteContent:{id}  → string                    (loaded on demand)
 *   userProfile       → UserProfile               (name + color)
 *   roomKeys          → RoomKeyEntry[]             (key→noteId index)
 */

type NoteMeta = Omit<Note, 'content'>;

function getStorage(): typeof chrome.storage.local {
  return chrome.storage.local;
}

export const StorageService = {
  /**
   * Returns metadata only (no content) for sidebar performance.
   */
  async getNoteList(): Promise<NoteMeta[]> {
    const result = await getStorage().get('notesMeta');
    return (result.notesMeta as NoteMeta[]) || [];
  },

  /**
   * Returns the content for a specific note by id.
   */
  async getNoteContent(id: string): Promise<string | null> {
    const key = `noteContent:${id}`;
    const result = await getStorage().get(key);
    return typeof result[key] === 'string' ? (result[key] as string) : null;
  },

  /**
   * Saves a note — updates metadata in the list and stores content separately.
   */
  async saveNote(note: Note): Promise<void> {
    const { content, ...meta } = note;
    const metas = await this.getNoteList();
    const index = metas.findIndex((n) => n.id === note.id);
    if (index >= 0) {
      metas[index] = meta;
    } else {
      metas.push(meta);
    }

    await getStorage().set({
      notesMeta: metas,
      [`noteContent:${note.id}`]: content,
    });
  },

  /**
   * Saves only the metadata for a note (e.g. title update without content change).
   */
  async saveNoteMeta(meta: NoteMeta): Promise<void> {
    const metas = await this.getNoteList();
    const index = metas.findIndex((n) => n.id === meta.id);
    if (index >= 0) {
      metas[index] = meta;
    } else {
      metas.push(meta);
    }
    await getStorage().set({ notesMeta: metas });
  },

  /**
   * Deletes a note — removes from metadata list and deletes content.
   */
  async deleteNote(id: string): Promise<void> {
    const metas = await this.getNoteList();
    const filtered = metas.filter((n) => n.id !== id);
    await getStorage().set({ notesMeta: filtered });
    await getStorage().remove(`noteContent:${id}`);
  },

  /**
   * Gets the user profile (name + color).
   */
  async getUserProfile(): Promise<UserProfile | null> {
    const result = await getStorage().get('userProfile');
    return (result.userProfile as UserProfile) || null;
  },

  /**
   * Sets the user profile.
   */
  async setUserProfile(profile: UserProfile): Promise<void> {
    await getStorage().set({ userProfile: profile });
  },

  /**
   * Gets all stored room key entries.
   */
  async getRoomKeys(): Promise<RoomKeyEntry[]> {
    const result = await getStorage().get('roomKeys');
    return (result.roomKeys as RoomKeyEntry[]) || [];
  },

  /**
   * Adds a room key entry to storage.
   */
  async addRoomKey(entry: RoomKeyEntry): Promise<void> {
    const keys = await this.getRoomKeys();
    keys.push(entry);
    await getStorage().set({ roomKeys: keys });
  },
};
