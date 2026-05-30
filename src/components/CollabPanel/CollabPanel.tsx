import React, { useState, useCallback } from 'react';
import { useNotesStore } from '../../store/useNotesStore';
import { CloseIcon, CopyIcon, CheckIcon, UsersIcon, LogOutIcon } from '../Icons';
import type { ConnectedUser } from '../../types';
import styles from './CollabPanel.module.css';

interface CollabPanelProps {
  isOpen: boolean;
  onClose: () => void;
  /** Current room key if in a session */
  roomKey: string | null;
  /** Connection status */
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | null;
  /** Connected users from awareness */
  connectedUsers: ConnectedUser[];
  /** Current user's name */
  currentUserName: string;
  /** Callbacks */
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (roomKey: string) => Promise<void>;
  onLeaveRoom: () => void;
}

const CollabPanel: React.FC<CollabPanelProps> = ({
  isOpen,
  onClose,
  roomKey,
  connectionStatus,
  connectedUsers,
  currentUserName,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');
  const [joinInput, setJoinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const isConnected = connectionStatus === 'connected' || connectionStatus === 'connecting';

  const handleCreateRoom = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await onCreateRoom();
    } catch (err: any) {
      setError(err.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  }, [onCreateRoom]);

  const handleJoinRoom = useCallback(async () => {
    if (!joinInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await onJoinRoom(joinInput.trim());
      setJoinInput('');
    } catch (err: any) {
      setError(err.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  }, [joinInput, onJoinRoom]);

  const handleCopyKey = useCallback(async () => {
    if (!roomKey) return;
    try {
      await navigator.clipboard.writeText(roomKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select the text
    }
  }, [roomKey]);

  const handleLeaveRoom = useCallback(() => {
    onLeaveRoom();
    setError(null);
  }, [onLeaveRoom]);

  const getStatusLabel = () => {
    switch (connectionStatus) {
      case 'connecting': return 'Connecting...';
      case 'connected': return `${connectedUsers.length} connected`;
      case 'disconnected': return 'Disconnected';
      default: return '';
    }
  };

  return (
    <div className={`${styles.panel} ${isOpen ? styles.open : ''}`}>
      <div className={styles.header}>
        <span className={styles.headerTitle}>Collaborate</span>
        <button className={styles.closeButton} onClick={onClose} title="Close">
          <CloseIcon size={14} />
        </button>
      </div>

      {/* Show connected state if in a session */}
      {isConnected && roomKey ? (
        <div className={styles.content}>
          <div className={styles.roomKeyDisplay}>
            <div className={styles.roomKeyLabel}>Room Key</div>
            <div className={styles.roomKey}>{roomKey}</div>
            <button className={styles.copyButton} onClick={handleCopyKey} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {copied ? (
                <>
                  <CheckIcon size={14} />
                  Copied!
                </>
              ) : (
                <>
                  <CopyIcon size={14} />
                  Copy Key
                </>
              )}
            </button>
          </div>

          <div className={styles.statusText}>
            <span className={`${styles.statusDot} ${styles[connectionStatus || 'disconnected']}`} />
            {getStatusLabel()}
          </div>

          <div className={styles.connectedSection}>
            <div className={styles.connectedTitle}>Connected users</div>
            <div className={styles.userList}>
              {connectedUsers.map((user) => (
                <div key={user.clientId} className={styles.userItem}>
                  <span
                    className={styles.userDot}
                    style={{ backgroundColor: user.color }}
                  />
                  <span className={styles.userName}>{user.name}</span>
                  {user.name === currentUserName && (
                    <span className={styles.youBadge}>you</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            className={styles.leaveButton}
            onClick={handleLeaveRoom}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <LogOutIcon size={16} />
            Leave Room
          </button>
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${activeTab === 'create' ? styles.active : ''}`}
              onClick={() => { setActiveTab('create'); setError(null); }}
            >
              Create Room
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'join' ? styles.active : ''}`}
              onClick={() => { setActiveTab('join'); setError(null); }}
            >
              Join Room
            </button>
          </div>

          <div className={styles.content}>
            {activeTab === 'create' ? (
              <>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', lineHeight: 1.6 }}>
                  Share this note with others. A unique room key will be generated that others can use to join.
                </p>
                <button
                  className={styles.actionButton}
                  onClick={handleCreateRoom}
                  disabled={loading}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <UsersIcon size={16} />
                  {loading ? `Creating as "${currentUserName}"...` : 'Create Room'}
                </button>
              </>
            ) : (
              <>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Enter room key</label>
                  <input
                    className={styles.roomInput}
                    type="text"
                    placeholder="e.g. swift-coral-42"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleJoinRoom();
                    }}
                    autoFocus
                  />
                </div>
                <button
                  className={styles.joinButton}
                  onClick={handleJoinRoom}
                  disabled={!joinInput.trim() || loading}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <UsersIcon size={16} />
                  {loading ? `Joining as "${currentUserName}"...` : 'Join Room'}
                </button>
              </>
            )}

            {currentUserName && !loading && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 'var(--space-md)', textAlign: 'center' }}>
                Collaborating as <strong>{currentUserName}</strong>
              </div>
            )}

            {error && <div className={styles.errorText}>{error}</div>}
          </div>
        </>
      )}
    </div>
  );
};

export default CollabPanel;
