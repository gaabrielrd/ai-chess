import { Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button, Input } from '@/shared/ui';
import { useNotes } from '../hooks/useNotes';
import styles from './NoteList.module.css';

export function NoteList() {
  const { notes, title, validationError, storageError, addNote, removeNote, updateTitle } =
    useNotes();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    addNote();
  }

  return (
    <div className={styles.container}>
      {storageError && (
        <p className={styles.storageError} role="alert">
          {storageError}
        </p>
      )}
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.inputGroup}>
          <Input
            label="Título da nota"
            id="note-title"
            value={title}
            onChange={(event) => updateTitle(event.target.value)}
            placeholder="Nova nota..."
            error={validationError || undefined}
          />
          <Button type="submit">
            <Plus className="icon icon-sm" aria-hidden="true" />
            Adicionar
          </Button>
        </div>
      </form>

      <div aria-live="polite">
        {notes.length === 0 ? (
          <p className={styles.emptyState}>Nenhuma nota ainda. Adicione a primeira!</p>
        ) : (
          <ul className={styles.list}>
            {notes.map((note) => (
              <li key={note.id} className={styles.noteItem}>
                <div className={styles.noteContent}>
                  <p className={styles.noteTitle}>{note.title}</p>
                  <p className={styles.noteDate}>{new Date(note.createdAt).toLocaleString()}</p>
                </div>
                <Button
                  variant="danger"
                  onClick={() => removeNote(note.id)}
                  aria-label={`Remover nota: ${note.title}`}
                >
                  <Trash2 className="icon icon-sm" aria-hidden="true" />
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
