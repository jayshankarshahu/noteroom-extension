import React, { useRef, useEffect, useCallback } from 'react';
import { Editor as MilkdownEditor, prosePluginsCtx, editorViewCtx } from '@milkdown/core';
import { commonmark } from '@milkdown/preset-commonmark';
import { history } from '@milkdown/plugin-history';
import { listener, listenerCtx } from '@milkdown/plugin-listener';
import { defaultValueCtx } from '@milkdown/core';
import { collab, collabServiceCtx } from '@milkdown/plugin-collab';
import { nord } from '@milkdown/theme-nord';
import { Plugin, TextSelection } from '@milkdown/prose/state';
import type * as Y from 'yjs';
import type { Awareness } from 'y-protocols/awareness';
import { DocumentIcon } from '../Icons';
import styles from './Editor.module.css';

// Import nord theme CSS
import '@milkdown/theme-nord/style.css';

// ProseMirror plugin to toggle a class on the editor's DOM node when it's empty
const placeholderPlugin = new Plugin({
  props: {
    attributes: {
      'data-placeholder': 'Start writing your note...',
      'spellcheck': 'false',
    },
  },
  view(editorView) {
    const update = (view: any) => {
      const { doc } = view.state;
      const isEmpty = doc.childCount === 1 && doc.firstChild.isBlock && doc.firstChild.content.size === 0;
      if (isEmpty) {
        view.dom.classList.add('is-empty');
      } else {
        view.dom.classList.remove('is-empty');
      }
    };
    update(editorView);
    return {
      update,
    };
  },
});

interface EditorProps {
  noteId: string;
  initialContent: string;
  ydoc: Y.Doc | null;               // null = solo mode
  awareness: Awareness | null;       // null = solo mode
  onContentChange: (content: string) => void;
  readOnly?: boolean;
}

const EditorComponent: React.FC<EditorProps> = ({
  noteId,
  initialContent,
  ydoc,
  awareness,
  onContentChange,
  readOnly = false,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const milkdownRef = useRef<MilkdownEditor | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Latest callback ref pattern to prevent stale closure bugs
  const onContentChangeRef = useRef(onContentChange);
  useEffect(() => {
    onContentChangeRef.current = onContentChange;
  }, [onContentChange]);

  // Debounced content change handler
  const handleContentChange = useCallback(
    (markdown: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        onContentChangeRef.current(markdown);
      }, 800);
    },
    []
  );

  useEffect(() => {
    if (!editorRef.current) return;

    const container = editorRef.current;
    let editorInstance: MilkdownEditor | null = null;
    let active = true;

    const initEditor = async () => {
      // Build the editor
      const builder = MilkdownEditor.make()
        .config(nord)
        .config((ctx) => {
          ctx.set('root' as any, container);

          if (!ydoc) {
            // Solo mode: set default content
            ctx.set(defaultValueCtx, initialContent || '');
          }

          // Register placeholder plugin
          ctx.update(prosePluginsCtx, (plugins) => [...plugins, placeholderPlugin]);

          // Set up listener for content changes (solo mode only for save)
          ctx.get(listenerCtx)
            .markdownUpdated((_ctx, markdown, _prevMarkdown) => {
              if (active) {
                handleContentChange(markdown);
              }
            });
        })
        .use(commonmark)
        .use(listener);

      // In solo mode, add history plugin
      // In collab mode, y-prosemirror handles undo/redo
      if (!ydoc) {
        builder.use(history);
      }

      // Add collab plugin if in collaboration mode
      // Critical: collab plugin must be added before setting initial content
      if (ydoc) {
        builder.use(collab);
      }

      const createdEditor = await builder.create();

      if (!active) {
        createdEditor.destroy();
        return;
      }

      editorInstance = createdEditor;

      // Focus editor and move cursor to the end of the document
      editorInstance.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        view.focus();
        const { state, dispatch } = view;
        const endPos = state.doc.content.size;
        const selection = TextSelection.create(state.doc, endPos);
        dispatch(state.tr.setSelection(selection).scrollIntoView());
      });

      // If in collab mode, bind the ydoc to the collab service
      if (ydoc && editorInstance && awareness) {
        editorInstance.action((ctx) => {
          const collabService = ctx.get(collabServiceCtx);
          collabService
            .bindDoc(ydoc)
            .setAwareness(awareness);

          // Seed the Y.Doc with existing content if present (room creator).
          // applyTemplate checks if the Yjs fragment is empty before applying,
          // so for joiners (initialContent='') this is a no-op and they
          // receive content via Yjs sync from the creator.
          if (initialContent) {
            collabService.applyTemplate(initialContent);
          }

          collabService.connect();
        });
      }

      milkdownRef.current = editorInstance;
    };

    initEditor();

    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (milkdownRef.current) {
        milkdownRef.current.destroy();
        milkdownRef.current = null;
      } else if (editorInstance) {
        (editorInstance as MilkdownEditor).destroy();
      }
    };
  }, [noteId, ydoc]); // Re-create editor when note changes or collab mode changes

  if (!noteId) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>
          <DocumentIcon size={48} style={{ color: 'var(--text-muted)' }} />
        </div>
        <div className={styles.emptyText}>Select a note to start editing</div>
        <div className={styles.emptySubtext}>
          Or create a new one from the sidebar
        </div>
      </div>
    );
  }

  return <div className={styles.editorWrapper} ref={editorRef} />;
};

export default EditorComponent;
