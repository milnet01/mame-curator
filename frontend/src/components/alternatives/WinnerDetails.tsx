import { NotesEditor } from "@/components/alternatives/NotesEditor";
import { WhyPickedPanel } from "@/components/alternatives/WhyPickedPanel";
import { useExplanation, useNotes, useNotesSave } from "@/hooks/useGameNotes";
import { strings } from "@/strings";

/**
 * mame-curator-1249 (CR-09-1): the version in use's notes, and why it was
 * picked. The notes box shows only once the saved notes have loaded, so a
 * save never replaces notes the user has not seen.
 */
export function WinnerDetails({ shortName }: { shortName: string }) {
  const explanation = useExplanation(shortName);
  const notes = useNotes(shortName);
  const save = useNotesSave(shortName);
  return (
    <>
      {notes.data && (
        <NotesEditor
          // NotesEditor's contract: a new game mounts a fresh editor.
          key={shortName}
          initial={notes.data.notes}
          onSave={async (text) => {
            await save.mutateAsync(text);
          }}
        />
      )}
      {notes.isError && (
        <p className="text-sm text-muted-foreground">
          {strings.alternatives.notesLoadFailed}
        </p>
      )}
      {explanation.data && <WhyPickedPanel explanation={explanation.data} />}
      {/* mame-curator-1283: its loading and failure are said, as the notes' are. */}
      {explanation.isPending && (
        <p className="text-sm text-muted-foreground">
          {strings.alternatives.whyPickedLoading}
        </p>
      )}
      {explanation.isError && (
        <p className="text-sm text-muted-foreground">
          {strings.alternatives.whyPickedLoadFailed}
        </p>
      )}
    </>
  );
}
