import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import {
  SessionsListingSchema,
  type Session,
  type SessionsListing,
} from "@/api/types";
import { useApiQuery } from "./useApi";
import { reloadFilterResults } from "./useConfig";

const KEY = ["sessions"] as const;

export function useSessions() {
  return useApiQuery<SessionsListing>(
    KEY,
    "/api/sessions",
    SessionsListingSchema,
  );
}

function sessionsRequest(args: {
  method: "POST" | "DELETE";
  path: string;
  body?: unknown;
}) {
  return apiRequest<SessionsListing>(args.path, SessionsListingSchema, {
    method: args.method,
    body: args.body,
  });
}

/** Every session change can change which games pass, as the session in use
 *  filters them (mame-curator-1248 CR-08-1). */
function stored(qc: QueryClient, next: SessionsListing) {
  qc.setQueryData(KEY, next);
  void reloadFilterResults(qc);
}

export function useSessionUpsert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { name: string; session: Session }) =>
      sessionsRequest({ method: "POST", path: "/api/sessions", body: args }),
    onSuccess: (next) => stored(qc, next),
  });
}

export function useSessionDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      sessionsRequest({
        method: "DELETE",
        path: `/api/sessions/${encodeURIComponent(name)}`,
      }),
    onSuccess: (next) => stored(qc, next),
  });
}

export function useSessionActivate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      sessionsRequest({
        method: "POST",
        path: `/api/sessions/${encodeURIComponent(name)}/activate`,
      }),
    onSuccess: (next) => stored(qc, next),
  });
}

export function useSessionDeactivate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      sessionsRequest({ method: "POST", path: "/api/sessions/_deactivate" }),
    onSuccess: (next) => stored(qc, next),
  });
}
