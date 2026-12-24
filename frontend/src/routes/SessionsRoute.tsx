import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { RouteLoadError } from "@/components/layout/RouteLoadError";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import {
  useSessions,
  useSessionActivate,
  useSessionDeactivate,
  useSessionDelete,
} from "@/hooks/useSessions";
import { apiErrorMessage, LASTING_TOAST } from "@/lib/apiErrorToast";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";
import { SessionsPage } from "./lazyPages";

export function SessionsRoute() {
  const navigate = useNavigate();
  const sessions = useSessions();
  const activate = useSessionActivate();
  const deactivate = useSessionDeactivate();
  const del = useSessionDelete();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Stays on the page, because a failed delete has already closed its dialog.
  // Each attempt clears the last one's words.
  const reportingAs = (words: string) => {
    setActionError(null);
    return {
      onError: (err: unknown) =>
        setActionError(
          `${words} ${apiErrorMessage(err)} ${strings.common.tryAgain}`,
        ),
    };
  };

  if (!sessions.data && loadFailed(sessions)) {
    return (
      <RouteLoadError
        message={strings.sessions.loadError}
        onRetry={() => void sessions.refetch()}
        retrying={sessions.isFetching}
      />
    );
  }
  if (sessions.isLoading) {
    return <LoadingStatus message={strings.loading.sessions} />;
  }

  const data = sessions.data ?? { active: null, sessions: {} };

  return (
    <>
      {actionError && (
        <p
          role="alert"
          className="break-words px-4 pt-4 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}
      <SessionsPage
        sessions={data.sessions}
        active={data.active}
        onActivate={(name) =>
          activate.mutate(
            name,
            reportingAs(strings.sessions.activateFailed(name)),
          )
        }
        onDeactivate={() =>
          deactivate.mutate(
            undefined,
            reportingAs(strings.sessions.deactivateFailed),
          )
        }
        onDelete={(name) => setPendingDelete(name)}
        onCreate={() => {
          // One id, so a second press does not stack a second copy.
          toast.message(strings.sessions.newSessionHint, {
            ...LASTING_TOAST,
            id: "new-session-hint",
          });
          navigate("/");
        }}
      />
      <ConfirmationDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={strings.sessions.confirmDelete.title}
        description={
          pendingDelete
            ? strings.sessions.confirmDelete.description(pendingDelete)
            : ""
        }
        actionLabel={
          pendingDelete
            ? strings.destructive.deleteSession(pendingDelete)
            : strings.sessions.actions.delete
        }
        onConfirm={() => {
          if (pendingDelete) {
            del.mutate(
              pendingDelete,
              reportingAs(strings.sessions.deleteFailed(pendingDelete)),
            );
          }
        }}
      />
    </>
  );
}
