import React, { useEffect, useCallback, useState, useRef } from 'react';
import { useNotesStore } from '../../store/useNotesStore';
import type { ConnectedUser } from '../../types';
import Sidebar from '../../components/Sidebar/Sidebar';
import TopBar from '../../components/TopBar/TopBar';
import EditorComponent from '../../components/Editor/Editor';
import NameModal from '../../components/NameModal/NameModal';
import ConfirmModal from '../../components/ConfirmModal/ConfirmModal';
import CollabPanel from '../../components/CollabPanel/CollabPanel';
import PresenceBar from '../../components/PresenceBar/PresenceBar';
import { CollabManager } from '../../services/collab/CollabManager';
import { createRoom, resolveRoom } from '../../services/roomKeys';
import { CheckIcon } from '../../components/Icons';
import type * as Y from 'yjs';
import type { Awareness } from 'y-protocols/awareness';
import styles from './App.module.css';
import statusStyles from './ConnectionStatus.module.css';

const App: React.FC = () => {
  const [initialized, setInitialized] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [nameModalRequired, setNameModalRequired] = useState(false);
  const [showSaveToast, setShowSaveToast] = useState(false);
  const [pendingSwitchAction, setPendingSwitchAction] = useState<(() => void) | null>(null);

  // Collab state
  const [collabManager, setCollabManager] = useState<CollabManager | null>(null);
  const [ydoc, setYdoc] = useState<Y.Doc | null>(null);
  const [awareness, setAwareness] = useState<Awareness | null>(null);
  const [roomKey, setRoomKey] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | null>(null);
  const [connectedUsers, setConnectedUsers] = useState<ConnectedUser[]>([]);

  // Pending collab action (deferred until name is set)
  const pendingCollabAction = useRef<(() => Promise<void>) | null>(null);

  const activeNoteId = useNotesStore((s) => s.activeNoteId);
  const activeNoteContent = useNotesStore((s) => s.activeNoteContent);
  const userProfile = useNotesStore((s) => s.userProfile);
  const collabPanelOpen = useNotesStore((s) => s.collabPanelOpen);
  const loadNotes = useNotesStore((s) => s.loadNotes);
  const loadUserProfile = useNotesStore((s) => s.loadUserProfile);
  const selectNote = useNotesStore((s) => s.selectNote);
  const createNote = useNotesStore((s) => s.createNote);
  const saveContent = useNotesStore((s) => s.saveContent);
  const setUserProfile = useNotesStore((s) => s.setUserProfile);
  const toggleCollabPanel = useNotesStore((s) => s.toggleCollabPanel);

  // Initialize on mount
  useEffect(() => {
    const init = async () => {
      await loadUserProfile();
      await loadNotes();
      setInitialized(true);
    };
    init();
  }, [loadNotes, loadUserProfile]);

  // Auto-select first note or create one on first launch
  useEffect(() => {
    if (!initialized) return;
    const notes = useNotesStore.getState().notes;

    if (notes.length > 0 && !activeNoteId) {
      selectNote(notes[0].id);
    } else if (notes.length === 0 && !activeNoteId) {
      createNote();
    }
  }, [initialized, activeNoteId, selectNote, createNote]);

  // Clean up collab when switching notes
  useEffect(() => {
    return () => {
      if (collabManager) {
        collabManager.destroy();
        setCollabManager(null);
        setYdoc(null);
        setAwareness(null);
        setRoomKey(null);
        setConnectionStatus(null);
        setConnectedUsers([]);
      }
    };
  }, [activeNoteId]);

  // Set up awareness listener
  useEffect(() => {
    if (!awareness || !userProfile) return;

    const updateUsers = () => {
      const states = awareness.getStates();
      const users: ConnectedUser[] = [];
      states.forEach((state, clientId) => {
        if (state.user) {
          users.push({
            clientId,
            name: state.user.name || 'Unknown',
            color: state.user.color || '#d4a847',
            cursor: state.user.cursor || null,
          });
        }
      });
      setConnectedUsers(users);
    };

    awareness.on('change', updateUsers);
    updateUsers(); // Initial read

    return () => {
      awareness.off('change', updateUsers);
    };
  }, [awareness, userProfile]);

  // Helper: start collab session
  const startCollabSession = useCallback(
    async (noteId: string, targetRoomKey?: string) => {
      const profile = useNotesStore.getState().userProfile;
      if (!profile) {
        // Defer until name is set
        pendingCollabAction.current = () => startCollabSession(noteId, targetRoomKey);
        setNameModalRequired(true);
        setShowNameModal(true);
        return;
      }

      // Destroy existing collab if any
      if (collabManager) {
        collabManager.destroy();
      }

      const manager = new CollabManager('webrtc', profile);

      manager.onStatusChange((status) => {
        setConnectionStatus(status);
      });

      manager.onPeersChange((count) => {
        // Peers change is handled via awareness listener
      });

      try {
        let resolvedNoteId = noteId;
        let key = targetRoomKey || null;

        if (targetRoomKey) {
          // Joining: resolve the room key to a noteId
          resolvedNoteId = await resolveRoom(targetRoomKey);
          key = targetRoomKey;
        } else {
          // Creating: create a room for our noteId
          key = await createRoom(noteId);
        }

        const doc = await manager.joinRoom(resolvedNoteId);

        setCollabManager(manager);
        setYdoc(doc);
        setAwareness(manager.getAwareness());
        setRoomKey(key);
        setConnectionStatus('connecting');

        // If we joined another person's room, we need to select their noteId
        if (targetRoomKey && resolvedNoteId !== activeNoteId) {
          // The note content will arrive via Yjs sync from peers
          // We create a local note entry for it
          const { notes, createSharedNote, selectNote } = useNotesStore.getState();
          const existing = notes.find((n) => n.id === resolvedNoteId);
          if (!existing) {
            await createSharedNote(resolvedNoteId);
          } else {
            selectNote(resolvedNoteId);
          }
        }
      } catch (err: any) {
        manager.destroy();
        throw err;
      }
    },
    [collabManager, activeNoteId, selectNote]
  );

  // Handle creating a room
  const handleCreateRoom = useCallback(async () => {
    if (!activeNoteId) return;
    await startCollabSession(activeNoteId);
  }, [activeNoteId, startCollabSession]);

  // Handle joining a room
  const handleJoinRoom = useCallback(
    async (key: string) => {
      if (!activeNoteId) return;
      await startCollabSession(activeNoteId, key);
    },
    [activeNoteId, startCollabSession]
  );

  // Handle leaving a room
  const handleLeaveRoom = useCallback(() => {
    if (collabManager) {
      collabManager.destroy();
      setCollabManager(null);
      setYdoc(null);
      setAwareness(null);
      setRoomKey(null);
      setConnectionStatus(null);
      setConnectedUsers([]);
    }
  }, [collabManager]);

  const handleSidebarSelectNote = useCallback((id: string) => {
    if (id === activeNoteId) return;
    if (roomKey) {
      setPendingSwitchAction(() => () => {
        handleLeaveRoom();
        selectNote(id);
      });
    } else {
      selectNote(id);
    }
  }, [activeNoteId, roomKey, handleLeaveRoom, selectNote]);

  const handleSidebarCreateNote = useCallback(async () => {
    if (roomKey) {
      setPendingSwitchAction(() => async () => {
        handleLeaveRoom();
        await createNote();
      });
    } else {
      await createNote();
    }
  }, [roomKey, handleLeaveRoom, createNote]);

  // Handle name modal submit
  const handleNameSubmit = useCallback(
    async (name: string, color: string) => {
      await setUserProfile({ name, color });
      setShowNameModal(false);
      setNameModalRequired(false);

      // Execute pending collab action if any
      if (pendingCollabAction.current) {
        const action = pendingCollabAction.current;
        pendingCollabAction.current = null;
        setTimeout(() => action(), 100);
      }
    },
    [setUserProfile]
  );

  // Handle name modal skip
  const handleNameSkip = useCallback(() => {
    setShowNameModal(false);
    setNameModalRequired(false);
    pendingCollabAction.current = null;
  }, []);

  // Handle content change from editor
  const handleContentChange = useCallback(
    (content: string) => {
      if (activeNoteId) {
        saveContent(activeNoteId, content);

        // Auto-title extraction: use first non-empty line (only if they don't have a custom title)
        const note = useNotesStore.getState().notes.find((n) => n.id === activeNoteId);
        if (note && !note.hasCustomTitle) {
          const lines = content.split('\n');
          const firstLine = lines.find((line) => line.trim().length > 0);
          if (firstLine) {
            const title = firstLine.replace(/^#+\s*/, '').trim().slice(0, 60);
            if (title && title !== note.title) {
              useNotesStore.getState().updateTitle(activeNoteId, title, false);
            }
          }
        }
      }
    },
    [activeNoteId, saveContent]
  );

  // Auto-dismiss save toast
  useEffect(() => {
    if (!showSaveToast) return;
    const t = setTimeout(() => setShowSaveToast(false), 2000);
    return () => clearTimeout(t);
  }, [showSaveToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;

      if (isMod && e.key === 'n') {
        e.preventDefault();
        createNote();
      }

      if (isMod && e.key === '[') {
        e.preventDefault();
        useNotesStore.getState().toggleSidebar();
      }

      if (isMod && e.key === 'k') {
        e.preventDefault();
        toggleCollabPanel();
      }

      if (isMod && e.key === 's') {
        e.preventDefault();
        setShowSaveToast(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createNote, toggleCollabPanel]);

  // Warn on tab close during active collab session
  useEffect(() => {
    if (!collabManager) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'You have an active collaboration session. Are you sure you want to leave?';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [collabManager]);

  if (!initialized) {
    return null; // No splash screen (UX principle: zero friction)
  }

  return (
    <>
      {showNameModal && (
        <NameModal
          onSubmit={handleNameSubmit}
          allowSkip={!nameModalRequired}
          onSkip={nameModalRequired ? undefined : handleNameSkip}
        />
      )}
      <ConfirmModal
        isOpen={!!pendingSwitchAction}
        title="Leave current room?"
        message="Switching or creating a note will disconnect you from the current collaborative session. Are you sure you want to leave?"
        onConfirm={() => {
          if (pendingSwitchAction) pendingSwitchAction();
          setPendingSwitchAction(null);
        }}
        onCancel={() => setPendingSwitchAction(null)}
      />
      <div className={styles.layout}>
        <Sidebar onSelectNote={handleSidebarSelectNote} onCreateNote={handleSidebarCreateNote} />
        <div className={styles.main}>
          <TopBar connectedUsers={connectedUsers} />
          <div className={styles.editorArea}>
            {activeNoteId && activeNoteContent !== null ? (
              <EditorComponent
                key={activeNoteId}
                noteId={activeNoteId}
                initialContent={activeNoteContent}
                ydoc={ydoc}
                awareness={awareness}
                onContentChange={handleContentChange}
              />
            ) : activeNoteId ? (
              <div className={styles.loadingState}>Loading note...</div>
            ) : (
              <EditorComponent
                noteId=""
                initialContent=""
                ydoc={null}
                awareness={null}
                onContentChange={() => {}}
              />
            )}

            <CollabPanel
              isOpen={collabPanelOpen}
              onClose={toggleCollabPanel}
              roomKey={roomKey}
              connectionStatus={connectionStatus}
              connectedUsers={connectedUsers}
              currentUserName={userProfile?.name || ''}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onLeaveRoom={handleLeaveRoom}
            />
          </div>

          {/* Connection status indicator — hidden in solo mode */}
          {connectionStatus && (
            <div className={statusStyles.connectionStatus}>
              <span className={`${statusStyles.statusDot} ${statusStyles[connectionStatus]}`} />
              {connectionStatus === 'connecting' && 'Connecting...'}
              {connectionStatus === 'connected' && `${connectedUsers.length} connected`}
              {connectionStatus === 'disconnected' && 'Disconnected'}
            </div>
          )}
        </div>
      </div>

      {showSaveToast && (
        <div className={styles.saveToast}>
          <CheckIcon size={14} style={{ color: '#d4a847' }} />
          <span>Notes are saved automatically.</span>
        </div>
      )}
    </>
  );
};

export default App;
