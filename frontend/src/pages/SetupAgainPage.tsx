/**
 * mame-curator-1261 — the first-time setup questions again, at
 * /settings/setup, with the answers in use filled in. The contract is
 * docs/specs/mame-curator-1145-setup-wizard.md §4.6.
 */
import { useState } from "react";
import { Navigate } from "react-router";
import { SettingsStep } from "@/components/guide/settings/SettingsStep";
import { SetupWizard } from "@/components/guide/steps/SetupWizard";
import { useConfig } from "@/hooks/useConfig";
import { useSetupCheck } from "@/hooks/useSetupCheck";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

export function SetupAgainPage() {
  const config = useConfig();
  const setupCheck = useSetupCheck();
  const [done, setDone] = useState<"saved" | "unchanged" | null>(null);

  if (done !== null) {
    return (
      <SettingsStep
        heading={
          done === "saved"
            ? strings.guide.setupAgain.saved
            : strings.guide.settings.nothingChanged
        }
      >
        <p className="text-xl">
          {done === "saved"
            ? strings.guide.setupAgain.savedHelp
            : strings.guide.setupAgain.unchangedHelp}
        </p>
      </SettingsStep>
    );
  }
  // With no games loaded this is still a first run, and /start asks that.
  if (setupCheck.data?.setup_required) return <Navigate to="/start" replace />;
  if (config.data && setupCheck.data) {
    return (
      <SetupWizard
        again={{
          inUse: config.data.paths,
          onDone: (changed) => setDone(changed ? "saved" : "unchanged"),
        }}
      />
    );
  }
  const error = config.error ?? setupCheck.error;
  return (
    <SettingsStep
      heading={error ? strings.guide.loadFailed : strings.guide.loading}
    >
      {error && (
        <p role="alert" className="text-xl text-destructive">
          {apiErrorMessage(error)}
        </p>
      )}
    </SettingsStep>
  );
}
