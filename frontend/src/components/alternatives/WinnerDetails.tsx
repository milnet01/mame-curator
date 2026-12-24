import { useState } from "react";

import { NotesEditor } from "@/components/alternatives/NotesEditor";
import { WhyPickedPanel } from "@/components/alternatives/WhyPickedPanel";
import { useExplanation, useNotes, useNotesSave } from "@/hooks/useGameNotes";
import { strings } from "@/strings";

/**
 * The notes box opens only on the notes the server holds now, so a save never
 * replaces notes the user has not seen. Keyed by game where it is used, so a
 * save made as it closes still goes to its own game.
 */
function GameNotes({ shortName }: { shortName: string }) {
  const notes = useNotes(shortName);
  const save = useNotesSave(shortName);
  // Once open it stays open, whatever a later reload does.
  const [opened, setOpened] = useState(false);
  if (!opened && notes.current && notes.data) setOpened(true);
  return (
    <>
      {opened && notes.data && (
        <NotesEditor
          initial={notes.data.notes}
          onSave={async (text) => {
            await save.mutateAsync(text);
          }}
        />
      )}
      {!opened && !notes.isError && (
        <p className="text-sm text-muted-foreground">
          {strings.alternatives.notesLoading}
        </p>
      )}
      {!opened && notes.isError && (
        <p className="text-sm text-muted-foreground">
          {strings.alternatives.notesLoadFailed}
        </p>
      )}
    </>
  );
}

/**
 * mame-curator-1249 (CR-09-1): the version in use's notes, and why it was
 * picked.
 */
export function WinnerDetails({ shortName }: { shortName: string }) {
  const explanation = useExplanation(shortName);
  return (
    <>
      <GameNotes key={shortName} shortName={shortName} />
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
