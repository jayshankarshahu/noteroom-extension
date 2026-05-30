/**
 * Room key service — handles HTTP calls to the signaling server
 * for room key creation and resolution.
 */

const getApiUrl = (): string => {
  return import.meta.env.VITE_ROOM_API_URL || 'http://localhost:4444/api';
};

/**
 * Creates a room for a given noteId.
 * Returns the human-readable room key (e.g. "tide-orange-71").
 */
export async function createRoom(noteId: string): Promise<string> {
  const response = await fetch(`${getApiUrl()}/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ noteId }),
  });

  if (!response.ok) {
    throw new Error(`Failed to create room: ${response.statusText}`);
  }

  const data = await response.json();
  return data.roomKey;
}

/**
 * Resolves a room key to a noteId.
 * Returns the noteId UUID associated with the room key.
 */
export async function resolveRoom(roomKey: string): Promise<string> {
  const response = await fetch(`${getApiUrl()}/rooms/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomKey: roomKey.toLowerCase().trim() }),
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Room not found or expired');
    }
    throw new Error(`Failed to resolve room: ${response.statusText}`);
  }

  const data = await response.json();
  return data.noteId;
}
