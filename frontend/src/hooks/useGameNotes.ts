/**
 * mame-curator-1249 (CR-09-1): why a game's version was picked, and the
 * user's notes on it, for the alternatives side panel.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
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

export function useNotes(shortName: string) {
  return useApiQuery<Notes>(
    notesKey(shortName),
    path(shortName, "notes"),
    NotesSchema,
  );
}

/** Saves the notes; the games reload, since a card shows whether it has any. */
export function useNotesSave(shortName: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notes: string) =>
      apiRequest<Notes>(path(shortName, "notes"), NotesSchema, {
        method: "PUT",
        body: { notes },
      }),
    onSuccess: (saved) => {
      qc.setQueryData(notesKey(shortName), saved);
      void qc.invalidateQueries({ queryKey: ["games"] });
    },
  });
}
