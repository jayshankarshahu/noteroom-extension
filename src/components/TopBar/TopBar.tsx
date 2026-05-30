import React, { useCallback, useState } from 'react';
import { useNotesStore } from '../../store/useNotesStore';
import PresenceBar from '../PresenceBar/PresenceBar';
import { MenuIcon, UsersIcon } from '../Icons';
import type { ConnectedUser } from '../../types';
import styles from './TopBar.module.css';

interface TopBarProps {
  connectedUsers?: ConnectedUser[];
}

const TopBar: React.FC<TopBarProps> = ({ connectedUsers = [] }) => {
  const activeNoteId = useNotesStore((s) => s.activeNoteId);
  const notes = useNotesStore((s) => s.notes);
  const activeNoteContent = useNotesStore((s) => s.activeNoteContent);
  const updateTitle = useNotesStore((s) => s.updateTitle);
  const toggleSidebar = useNotesStore((s) => s.toggleSidebar);
  const toggleCollabPanel = useNotesStore((s) => s.toggleCollabPanel);

  const [isFocused, setIsFocused] = useState(false);

  const activeNote = notes.find((n) => n.id === activeNoteId);

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!activeNoteId) return;
      updateTitle(activeNoteId, e.target.value, true); // Manual edit is true!
    },
    [activeNoteId, updateTitle]
  );

  const getFirstLine = useCallback(() => {
    if (!activeNoteContent) return '';
    const lines = activeNoteContent.split('\n');
    const firstLine = lines.find((line) => line.trim().length > 0);
    return firstLine ? firstLine.replace(/^#+\s*/, '').trim().slice(0, 60) : '';
  }, [activeNoteContent]);

  const firstLineSuggestion = getFirstLine();
  const showSuggestion = isFocused && firstLineSuggestion && firstLineSuggestion !== activeNote?.title;

  return (
    <div className={styles.topBar}>
      <button
        className={styles.toggleSidebar}
        onClick={toggleSidebar}
        title="Toggle Sidebar (Cmd+[)"
      >
        <MenuIcon size={18} />
      </button>

      <div className={styles.titleContainer}>
        {activeNote?.isShared && (
          <span className={styles.sharedIndicator} title="Shared note is live">
            <UsersIcon size={14} style={{ color: 'var(--accent)' }} />
          </span>
        )}
        <input
          className={styles.titleInput}
          type="text"
          placeholder="Untitled Note"
          value={activeNote?.title || ''}
          onChange={handleTitleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={!activeNoteId}
        />
        {showSuggestion && (
          <div
            className={styles.suggestionPill}
            onMouseDown={(e) => {
              // Use onMouseDown to prevent focus loss before click completes
              e.preventDefault();
              if (activeNoteId && firstLineSuggestion) {
                updateTitle(activeNoteId, firstLineSuggestion, true);
                setIsFocused(false);
              }
            }}
          >
            <span className={styles.suggestionLightbulb}>💡</span>
            Suggest: <strong className={styles.suggestionText}>"{firstLineSuggestion}"</strong>
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <PresenceBar users={connectedUsers} />

        {activeNoteId && (
          <button
            className={styles.shareButton}
            onClick={toggleCollabPanel}
            title="Share & Collaborate (Cmd+K)"
          >
            <UsersIcon size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

export default TopBar;
