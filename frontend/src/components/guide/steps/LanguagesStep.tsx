/**
 * mame-curator-1217 — "Which languages can you read?" Like "Hide
 * compilations?", the answer is a filter the server applies, so it is saved
 * to config before the next step counts the games.
 */
import { useState } from "react";
import { GuideStep } from "../GuideStep";
import { useTellFailureIfLeft } from "../useTellFailureIfLeft";
import { LanguagePicker } from "../LanguagePicker";
import { MissingFileNote } from "../MissingFileNote";
import { useConfig, useConfigPatch } from "@/hooks/useConfig";
import { useMissingFiles } from "@/hooks/useMissingFiles";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { sameLanguages } from "@/lib/languages";
import { strings } from "@/strings";

interface LanguagesStepProps {
  stepNumber: number;
  stepCount: number;
  onBack: () => void;
  onNext: () => void;
}

export function LanguagesStep({
  stepNumber,
  stepCount,
  onBack,
  onNext,
}: LanguagesStepProps) {
  const config = useConfig();
  // quiet: the step moves on or says what went wrong, so no toast repeats it.
  const patch = useConfigPatch({ quiet: true });
  useTellFailureIfLeft(patch.isPending);
  const [error, setError] = useState<string | null>(null);
  const missing = useMissingFiles();
  const filters = config.data?.filters;

  const save = (next: string[]) => {
    if (!filters) return;
    // Already in use: nothing to save, and no new snapshot.
    if (sameLanguages(next, filters.keep_languages)) {
      onNext();
      return;
    }
    setError(null);
    patch.mutate(
      { filters: { keep_languages: next } },
      {
        onSuccess: onNext,
        onError: (err) => setError(apiErrorMessage(err)),
      },
    );
  };

  return (
    <GuideStep
      heading={strings.guide.languages.heading}
      stepNumber={stepNumber}
      stepCount={stepCount}
      onBack={onBack}
      exitLabel={strings.guide.exit}
    >
      {config.isPending && <p className="text-xl">{strings.guide.loading}</p>}
      {config.isError && (
        <p role="alert" className="text-xl text-destructive">
          {apiErrorMessage(config.error)}
        </p>
      )}
      {missing.languages && <MissingFileNote file="languages" startsOver />}
      {filters && (
        <LanguagePicker
          current={filters.keep_languages}
          busy={patch.isPending}
          error={error}
          onSave={save}
        />
      )}
    </GuideStep>
  );
}
