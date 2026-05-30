import React from 'react';
import type { ConnectedUser } from '../../types';
import styles from './PresenceBar.module.css';

interface PresenceBarProps {
  users: ConnectedUser[];
  maxVisible?: number;
}

/**
 * Gets the initial(s) from a user name.
 */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 1).toUpperCase();
}

const PresenceBar: React.FC<PresenceBarProps> = ({ users, maxVisible = 5 }) => {
  if (users.length === 0) return null;

  const visible = users.slice(0, maxVisible);
  const overflowCount = users.length - maxVisible;

  return (
    <div className={styles.presenceBar}>
      {visible.map((user) => (
        <div
          key={user.clientId}
          className={styles.avatar}
          style={{ backgroundColor: user.color }}
        >
          {getInitials(user.name)}
          <span className={styles.tooltip}>{user.name}</span>
        </div>
      ))}
      {overflowCount > 0 && (
        <div className={styles.overflow}>+{overflowCount}</div>
      )}
    </div>
  );
};

export default PresenceBar;
