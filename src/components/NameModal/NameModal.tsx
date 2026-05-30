import React, { useState, useCallback } from 'react';
import styles from './NameModal.module.css';

const USER_COLORS = [
  '#d4a847', '#4F9768', '#5B8DD9', '#BE524B',
  '#9B6DD9', '#D97B4F', '#4FB8BE',
];

interface NameModalProps {
  /** Called when user submits a name */
  onSubmit: (name: string, color: string) => void;
  /** If true, allow skipping (solo mode). If false, name is required (collab). */
  allowSkip?: boolean;
  /** Called when user skips */
  onSkip?: () => void;
}

const NameModal: React.FC<NameModalProps> = ({ onSubmit, allowSkip = true, onSkip }) => {
  const [name, setName] = useState('');

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = name.trim().slice(0, 30);
      if (!trimmed) return;
      // Assign a random color from the palette
      const color = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
      onSubmit(trimmed, color);
    },
    [name, onSubmit]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleSubmit(e as unknown as React.FormEvent);
      }
    },
    [handleSubmit]
  );

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.logo}>NoteRoom</div>
        <p className={styles.subtitle}>
          A zero-login, peer-to-peer collaborative notepad.
          Your notes never leave your device.
        </p>
        <form onSubmit={handleSubmit}>
          <label className={styles.label}>What should we call you?</label>
          <input
            className={styles.input}
            type="text"
            placeholder="Enter your name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            maxLength={30}
          />
          <button
            className={styles.button}
            type="submit"
            disabled={!name.trim()}
          >
            Get Started
          </button>
        </form>
        {allowSkip && onSkip && (
          <button className={styles.skipLink} onClick={onSkip}>
            Skip for now — I'll set my name later
          </button>
        )}
      </div>
    </div>
  );
};

export default NameModal;
