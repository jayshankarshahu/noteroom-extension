import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type { Note, UserProfile, CollabSession } from '../types';
import { StorageService } from '../services/storage';

type NoteMeta = Omit<Note, 'content'>;

const FUN_ADJECTIVES = [
  'Spooky', 'Quantum', 'Neon', 'Cosmic', 'Funky', 'Dancing', 'Secret', 'Flying', 'Glitchy', 'Bouncing',
  'Pixel', 'Sleepy', 'Wobbly', 'Electric', 'Magic', 'Golden', 'Lost', 'Happy', 'Hidden', 'Hyper',
  'Retro', 'Super', 'Sonic', 'Lunar', 'Solar', 'Alien', 'Starlight', 'Sneaky', 'Jolly', 'Chill'
];
const FUN_NOUNS = [
  'Panda', 'Nebula', 'Octopus', 'Banana', 'Rocket', 'Penguin', 'Llama', 'Cactus', 'Unicorn', 'Waffle',
  'Spaceship', 'Wizard', 'Avocado', 'Dinosaur', 'Koala', 'Comet', 'Robot', 'Potato', 'Marshmallow', 'Ninja',
  'Cupcake', 'Gopher', 'Kitten', 'Dragon', 'Squirrel', 'Badger', 'Hamster', 'Cheetah', 'Falcon'
];
const FUN_CONCEPTS = [
  'Adventure', 'Jamboree', 'Odyssey', 'Symphony', 'Rebellion', 'Carnival', 'Paradox', 'Eclipse', 'Whisper', 'Mirage',
  'Giggle', 'Festival', 'Galaxy', 'Castle', 'Voyage', 'Dream', 'Jungle', 'Ocean', 'Echo', 'Quest',
  'Summit', 'Escape', 'Kingdom', 'Empire', 'Legacy', 'Chronicle', 'Station', 'Harbor', 'Temple', 'Oasis'
];

export function generateFunTitle(): string {
  const adj = FUN_ADJECTIVES[Math.floor(Math.random() * FUN_ADJECTIVES.length)];
  const noun = FUN_NOUNS[Math.floor(Math.random() * FUN_NOUNS.length)];
  const concept = FUN_CONCEPTS[Math.floor(Math.random() * FUN_CONCEPTS.length)];
  return `${adj} ${noun} ${concept}`;
}

const USER_COLORS = [
  '#d4a847', // gold (accent)
  '#4F9768', // green
  '#5B8DD9', // blue
  '#BE524B', // red
  '#9B6DD9', // purple
  '#D97B4F', // orange
  '#4FB8BE', // teal
];

interface NotesStore {
  // State
  notes: NoteMeta[];
  activeNoteId: string | null;
  activeNoteContent: string | null;
  userProfile: UserProfile | null;
  collabSession: CollabSession | null;
  sidebarOpen: boolean;
  collabPanelOpen: boolean;

  // Actions
  loadNotes: () => Promise<void>;
  selectNote: (id: string) => Promise<void>;
  createNote: () => Promise<Note>;
  createSharedNote: (id: string) => Promise<Note>;
  deleteNote: (id: string) => Promise<void>;
  updateTitle: (id: string, title: string, isManual?: boolean) => void;
  saveContent: (id: string, content: string) => Promise<void>;
  setUserProfile: (profile: UserProfile) => Promise<void>;
  loadUserProfile: () => Promise<void>;
  setCollabSession: (session: CollabSession | null) => void;
  toggleSidebar: () => void;
  toggleCollabPanel: () => void;
}

// Debounce timer for saving metadata
let titleSaveTimeout: ReturnType<typeof setTimeout> | null = null;

export const useNotesStore = create<NotesStore>((set, get) => ({
  // Initial state
  notes: [],
  activeNoteId: null,
  activeNoteContent: null,
  userProfile: null,
  collabSession: null,
  sidebarOpen: true,
  collabPanelOpen: false,

  loadNotes: async () => {
    const notes = await StorageService.getNoteList();
    // Sort by updatedAt descending (most recent first)
    notes.sort((a, b) => b.updatedAt - a.updatedAt);
    set({ notes });
  },

  selectNote: async (id: string) => {
    set({ activeNoteId: id, activeNoteContent: null });
    const content = await StorageService.getNoteContent(id);
    set({ activeNoteContent: content !== null ? content : '' });
  },

  createNote: async () => {
    const now = Date.now();
    const note: Note = {
      id: uuidv4(),
      title: generateFunTitle(),
      content: '',
      createdAt: now,
      updatedAt: now,
      isShared: false,
      hasCustomTitle: false,
    };
    await StorageService.saveNote(note);
    const notes = await StorageService.getNoteList();
    notes.sort((a, b) => b.updatedAt - a.updatedAt);
    set({ notes, activeNoteId: note.id, activeNoteContent: '' });
    return note;
  },

  createSharedNote: async (id: string) => {
    const now = Date.now();
    const note: Note = {
      id,
      title: 'Shared note',
      content: '',
      createdAt: now,
      updatedAt: now,
      isShared: true,
      hasCustomTitle: true,
    };
    await StorageService.saveNote(note);
    const notes = await StorageService.getNoteList();
    notes.sort((a, b) => b.updatedAt - a.updatedAt);
    set({ notes, activeNoteId: note.id, activeNoteContent: '' });
    return note;
  },

  deleteNote: async (id: string) => {
    await StorageService.deleteNote(id);
    const { activeNoteId } = get();
    const notes = await StorageService.getNoteList();
    notes.sort((a, b) => b.updatedAt - a.updatedAt);

    if (activeNoteId === id) {
      // Select the next available note, or null
      const nextNote = notes.length > 0 ? notes[0] : null;
      if (nextNote) {
        const content = await StorageService.getNoteContent(nextNote.id);
        set({ notes, activeNoteId: nextNote.id, activeNoteContent: content });
      } else {
        set({ notes, activeNoteId: null, activeNoteContent: null });
      }
    } else {
      set({ notes });
    }
  },

  updateTitle: (id: string, title: string, isManual: boolean = true) => {
    // Optimistic update in UI
    set((state) => ({
      notes: state.notes.map((n) =>
        n.id === id
          ? {
              ...n,
              title,
              hasCustomTitle: isManual ? true : n.hasCustomTitle,
              updatedAt: Date.now(),
            }
          : n
      ),
    }));

    // Debounced save to storage
    if (titleSaveTimeout) clearTimeout(titleSaveTimeout);
    titleSaveTimeout = setTimeout(async () => {
      const { notes } = get();
      const meta = notes.find((n) => n.id === id);
      if (meta) {
        await StorageService.saveNoteMeta(meta);
      }
    }, 500);
  },

  saveContent: async (id: string, content: string) => {
    const { notes } = get();
    const meta = notes.find((n) => n.id === id);
    if (!meta) return;

    const updatedNote: Note = {
      ...meta,
      content,
      updatedAt: Date.now(),
    };
    await StorageService.saveNote(updatedNote);
    set({ activeNoteContent: content });

    // Update meta in the notes list
    set((state) => ({
      notes: state.notes.map((n) =>
        n.id === id ? { ...n, updatedAt: updatedNote.updatedAt } : n
      ),
    }));
  },

  setUserProfile: async (profile: UserProfile) => {
    await StorageService.setUserProfile(profile);
    set({ userProfile: profile });
  },

  loadUserProfile: async () => {
    const profile = await StorageService.getUserProfile();
    set({ userProfile: profile });
  },

  setCollabSession: (session: CollabSession | null) => {
    set({ collabSession: session });
  },

  toggleSidebar: () => {
    set((state) => ({ sidebarOpen: !state.sidebarOpen }));
  },

  toggleCollabPanel: () => {
    set((state) => ({ collabPanelOpen: !state.collabPanelOpen }));
  },
}));
