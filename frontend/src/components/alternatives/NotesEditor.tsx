import { useEffect, useRef, useState } from "react";
import { NOTE_MAX_CHARS } from "@/api/types";
import { Label } from "@/components/ui/label";
import { toastApiError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

interface NotesEditorProps {
  initial: string;
  onSave: (notes: string) => Promise<void>;
}

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Notes editor for the alternatives drawer.
 *
 * **Mount-on-game-change contract.** When the parent navigates to a
 * different game, it MUST pass a stable `key` (typically the game's
 * short_name) so React re-mounts the editor with fresh state. We do
 * NOT do an in-render `initial !== lastInitial` comparison — that
 * pattern requires reading refs during render, which the React 19
 * compiler eslint rules forbid. The unmount-and-remount story is
 * cheaper than the manual sync was, plus it eliminates the stale-
 * "Saved"-flash-on-game-switch race (FP11 § D2).
 *
 * **Save lifecycle.** Blur with an unchanged draft is a no-op (and
 * preserves the prior save-state badge). Blur with a changed draft
 * fires `onSave`; on success the draft becomes the new lastSaved
 * baseline; on failure the badge flips to `error` (role="alert" so
 * AT users hear the failure) and stays until the next successful
 * save or unmount. Each save attempt resets to `saving` first, so
 * the user can't see a stale `error` while a fresh attempt is in
 * flight.
 *
 * **Closing without a blur.** Esc closes the panel with focus still in the
 * box, and React sends no blur then, so text not yet saved is saved on unmount.
 * A save that fails once the box is gone says so in a toast.
 */
export function NotesEditor({ initial, onSave }: NotesEditorProps) {
  const [draft, setDraft] = useState(initial);
  const [lastSaved, setLastSaved] = useState(initial);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  /** The last change was not taken: it would have passed the limit. */
  const [refused, setRefused] = useState(false);
  // By character, as the server counts: `maxLength` counts an emoji twice.
  const used = [...draft].length;

  /** Text typed and not yet handed to `onSave`. */
  const unsaved = useRef<string | null>(null);
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  });
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (unsaved.current !== null) {
        saveRef.current(unsaved.current).catch(toastApiError);
      }
    };
  }, []);

  const handleBlur = async () => {
    if (draft === lastSaved) return;
    unsaved.current = null;
    setSaveState("saving");
    try {
      await onSave(draft);
      setLastSaved(draft);
      setSaveState("saved");
    } catch (error) {
      // With the panel closed, the badge below has nobody to tell.
      if (gone.current) toastApiError(error);
      unsaved.current ??= draft;
      setSaveState("error");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="notes-editor">{strings.alternatives.notesLabel}</Label>
        <span
          className="text-xs text-muted-foreground"
          role={saveState === "error" ? "alert" : "status"}
          aria-live={saveState === "error" ? "assertive" : "polite"}
          aria-atomic="true"
        >
          {saveState === "saving" && strings.notes.saving}
          {saveState === "saved" && strings.notes.saved}
          {saveState === "error" && strings.notes.saveError}
        </span>
      </div>
      <textarea
        id="notes-editor"
        value={draft}
        aria-describedby="notes-editor-count"
        onChange={(e) => {
          const text = e.target.value;
          const length = [...text].length;
          // Not cut to fit: a paste would lose its end with nobody told.
          const over = length > NOTE_MAX_CHARS && length > used;
          setRefused(over);
          if (over) return;
          unsaved.current = text === lastSaved ? null : text;
          setDraft(text);
        }}
        onBlur={handleBlur}
        placeholder={strings.alternatives.notesPlaceholder}
        rows={4}
        className="w-full rounded border bg-background p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <p id="notes-editor-count" className="text-xs text-muted-foreground">
        {strings.alternatives.notesCount(used, NOTE_MAX_CHARS)}
      </p>
      {/* Always there, so what appears in it is announced. */}
      <p role="status" className="text-xs">
        {(refused || used >= NOTE_MAX_CHARS) &&
          strings.alternatives.notesFull(NOTE_MAX_CHARS)}
      </p>
    </div>
  );
}
