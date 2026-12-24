/**
 * mame-curator-1249 (CR-09-1): why a game's version was picked, and the
 * user's notes on it, for the alternatives side panel.
 */
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  ExplanationSchema,
  NotesSchema,
  type Explanation,
  type Notes,
} from "@/api/types";
import { useApiQuery } from "./useApi";

const path = (shortName: string, what: string) =>
  `/api/games/${encodeURIComponent(shortName)}/${what}`;

/** Under `alternatives`, so a new pick or a filter change reloads it. */
export function useExplanation(shortName: string) {
  return useApiQuery<Explanation>(
    ["alternatives", shortName, "explanation"],
    path(shortName, "explanation"),
    ExplanationSchema,
  );
}

const notesKey = (shortName: string) => ["notes", shortName] as const;
const saveKey = (shortName: string) => ["notes-save", shortName] as const;

/**
 * `current` is true when `data` is what the server holds now, or text being
 * saved. An older cached answer must not open in the editor, where a save
 * would put it over newer notes, such as imported ones (mame-curator-1303).
 */
export function useNotes(shortName: string) {
  const saving = useIsMutating({ mutationKey: saveKey(shortName) }) > 0;
  const notes = useApiQuery<Notes>(
    notesKey(shortName),
    path(shortName, "notes"),
    NotesSchema,
    // While saving, the cache holds the typed text and the server may not yet.
    { refetchOnMount: saving ? false : "always" },
  );
  const current = saving || (notes.isFetchedAfterMount && !notes.isError);
  return { ...notes, current };
}

/** Saves the notes; the games reload, since a card shows whether it has any. */
export function useNotesSave(shortName: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: saveKey(shortName),
    mutationFn: (notes: string) =>
      apiRequest<Notes>(path(shortName, "notes"), NotesSchema, {
        method: "PUT",
        body: { notes },
      }),
    // The text goes into the cache as the save starts, so a panel reopened
    // before the answer does not show, and later save over it with, the old one.
    onMutate: async (notes) => {
      await qc.cancelQueries({ queryKey: notesKey(shortName) });
      const before = qc.getQueryData<Notes>(notesKey(shortName));
      qc.setQueryData<Notes>(notesKey(shortName), { notes });
      return { before };
    },
    onError: (_error, notes, context) => {
      const key = notesKey(shortName);
      if (qc.getQueryData<Notes>(key)?.notes === notes) {
        qc.setQueryData(key, context?.before);
      }
      // What the server holds is the truth, whichever save failed.
      void qc.invalidateQueries({ queryKey: key });
    },
    onSuccess: (saved, notes) => {
      // A later save may already hold the cache.
      if (qc.getQueryData<Notes>(notesKey(shortName))?.notes === notes) {
        qc.setQueryData(notesKey(shortName), saved);
      }
      void qc.invalidateQueries({ queryKey: ["games"] });
    },
  });
}
