import React, { useCallback } from 'react';
import { useNotesStore } from '../../store/useNotesStore';
import { PlusIcon, DocumentIcon, LinkIcon, TrashIcon, FileTextIcon } from '../Icons';
import styles from './Sidebar.module.css';

/**
 * Formats a timestamp into a relative time string (e.g. "2 hours ago").
 */
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

interface SidebarProps {
  onSelectNote?: (id: string) => void;
  onCreateNote?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onSelectNote, onCreateNote }) => {
  const notes = useNotesStore((s) => s.notes);
  const activeNoteId = useNotesStore((s) => s.activeNoteId);
  const sidebarOpen = useNotesStore((s) => s.sidebarOpen);
  const selectNote = useNotesStore((s) => s.selectNote);
  const createNote = useNotesStore((s) => s.createNote);
  const deleteNote = useNotesStore((s) => s.deleteNote);

  const handleCreate = useCallback(async () => {
    if (onCreateNote) {
      onCreateNote();
    } else {
      await createNote();
    }
  }, [createNote, onCreateNote]);

  const handleSelect = useCallback((id: string) => {
    if (onSelectNote) {
      onSelectNote(id);
    } else {
      selectNote(id);
    }
  }, [selectNote, onSelectNote]);

  const handleDelete = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      deleteNote(id);
    },
    [deleteNote]
  );

  return (
    <aside className={`${styles.sidebar} ${!sidebarOpen ? styles.collapsed : ''}`}>
      <div className={styles.header}>
        <span className={styles.logo}>NoteRoom</span>
        <button
          className={styles.newButton}
          onClick={handleCreate}
          title="New Note (Cmd+N)"
        >
          <PlusIcon size={18} />
        </button>
      </div>

      {notes.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <DocumentIcon size={40} style={{ color: 'var(--text-muted)' }} />
          </div>
          <div className={styles.emptyText}>
            No notes yet.<br />
            Create one to get started.
          </div>
        </div>
      ) : (
        <div className={styles.noteList}>
          {notes.map((note) => (
            <div
              key={note.id}
              className={`${styles.noteItem} ${activeNoteId === note.id ? styles.active : ''}`}
              onClick={() => handleSelect(note.id)}
            >
              <div className={styles.noteInfo}>
                <div className={styles.noteTitle}>
                  <FileTextIcon size={13} style={{ marginRight: '6px', opacity: 0.5, flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {note.title || 'Untitled Note'}
                  </span>
                </div>
                <div className={styles.noteTime}>
                  {formatRelativeTime(note.updatedAt)}
                </div>
              </div>
              {note.isShared && (
                <span className={styles.sharedIcon} title="Shared note">
                  <LinkIcon size={13} style={{ color: 'var(--accent)' }} />
                </span>
              )}
              <button
                className={styles.deleteButton}
                onClick={(e) => handleDelete(e, note.id)}
                title="Delete note"
              >
                <TrashIcon size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
