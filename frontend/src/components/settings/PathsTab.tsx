import { useState } from "react";

import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { AllowedRootsList } from "@/components/settings/AllowedRootsList";
import { PathField } from "@/components/settings/PathField";
import { strings } from "@/strings";
import type { AppConfigResponse } from "@/api/types";

type PathsCfg = AppConfigResponse["paths"];

interface PathsTabProps {
  paths: PathsCfg;
  onChange: <K extends keyof PathsCfg>(key: K, value: PathsCfg[K]) => void;
  /** The MAME build the listxml file says wrote it, once read. */
  listxmlBuild?: string | null;
}

/** The Paths tab: where the app's files are, and what else it may look in. */
export function PathsTab({ paths, onChange, listxmlBuild }: PathsTabProps) {
  // FP12 § H — DAT swap is destructive (replaces the whole library);
  // hold the pending value here until the user confirms.
  const [pendingDat, setPendingDat] = useState<string | null>(null);

  return (
    <>
      <PathField
        id="paths-source-roms"
        label={strings.settings.pathRowLabels.sourceRoms}
        value={paths.source_roms}
        onCommit={(next) => onChange("source_roms", next)}
      />
      <PathField
        id="paths-dest-roms"
        label={strings.settings.pathRowLabels.destination}
        value={paths.dest_roms}
        onCommit={(next) => onChange("dest_roms", next)}
      />
      <PathField
        id="paths-source-dat"
        label={strings.settings.pathRowLabels.dat}
        value={paths.source_dat}
        mode="file"
        onCommit={setPendingDat}
      />
      <PathField
        id="paths-retroarch-playlist"
        label={strings.settings.pathRowLabels.retroarchPlaylist}
        value={paths.retroarch_playlist}
        mode="file"
        onCommit={(next) => onChange("retroarch_playlist", next)}
      />
      {/* FP29 — Launch-button gate (FP22-B) reads
            ``retroarch_configured = retroarch && retroarch_core``;
            both fields are nullable on the backend, so blank input
            round-trips to ``null`` rather than ``""``. */}
      <PathField
        id="paths-retroarch"
        label={strings.settings.pathRowLabels.retroarchExecutable}
        value={paths.retroarch}
        mode="file"
        optional
        onCommit={(next) => onChange("retroarch", next)}
      />
      <PathField
        id="paths-retroarch-core"
        label={strings.settings.pathRowLabels.retroarchCore}
        value={paths.retroarch_core}
        mode="file"
        optional
        onCommit={(next) => onChange("retroarch_core", next)}
      />
      <PathField
        id="paths-listxml"
        label={strings.settings.pathRowLabels.listxml}
        value={paths.listxml}
        mode="file"
        optional
        onCommit={(next) => onChange("listxml", next)}
      />
      {listxmlBuild && (
        <p className="text-sm text-muted-foreground">
          {strings.settings.listxmlBuild(listxmlBuild)}
        </p>
      )}
      {pendingDat !== null && (
        <ConfirmationDialog
          open
          onOpenChange={(o) => {
            if (!o) setPendingDat(null);
          }}
          title={strings.settings.datSwapConfirmTitle}
          description={strings.settings.datSwapConfirm}
          actionLabel={strings.settings.datSwapActionLabel(pendingDat)}
          destructive
          onConfirm={() => onChange("source_dat", pendingDat)}
        />
      )}
      <AllowedRootsList />
    </>
  );
}
