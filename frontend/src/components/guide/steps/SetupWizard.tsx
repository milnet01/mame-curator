import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GuideAction } from "../GuideAction";
import { GuideStep } from "../GuideStep";
import { useTellFailureIfLeft } from "../useTellFailureIfLeft";
import { FsBrowser } from "@/components/settings/FsBrowser";
import { ApiError, apiRequest } from "@/api/client";
import { DatCheckSchema } from "@/api/schemas";
import type { SetupCheck } from "@/api/types";
import { useConfig, useConfigPatch } from "@/hooks/useConfig";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { folderOf } from "@/lib/folderOf";
import {
  changedSetupPaths,
  firstSetupPaths,
  type SetupAnswers,
} from "@/lib/setupAnswers";
import { strings } from "@/strings";

type Answer = keyof SetupAnswers;

const STEPS: readonly {
  answer: Answer;
  words: typeof strings.guide.setup.games;
}[] = [
  { answer: "source_roms", words: strings.guide.setup.games },
  { answer: "source_dat", words: strings.guide.setup.list },
  { answer: "dest_roms", words: strings.guide.setup.dest },
];
const LIST_STEP = STEPS.findIndex(({ answer }) => answer === "source_dat");
const LAST_STEP = STEPS.length - 1;

interface SetupWizardProps {
  /** mame-curator-1261: the user asked for the questions again, from Settings. */
  again?: {
    /** The answers in use, filled in for the user to keep or change. */
    inUse: SetupAnswers;
    /** Every question is answered; `changed` says whether anything was saved. */
    onDone: (changed: boolean) => void;
  };
}

/**
 * mame-curator-1145 — three questions, then one save, then the guide. See
 * docs/specs/mame-curator-1145-setup-wizard.md. On a first run nothing is
 * pre-filled, because the starter config's folders are empty ones the app made.
 */
export function SetupWizard({ again }: SetupWizardProps) {
  const config = useConfig();
  const patch = useConfigPatch({ quiet: true });
  useTellFailureIfLeft(patch.isPending);
  const queryClient = useQueryClient();
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<SetupAnswers>>(() =>
    again
      ? {
          source_roms: again.inUse.source_roms,
          source_dat: again.inUse.source_dat,
          dest_roms: again.inUse.dest_roms,
        }
      : {},
  );
  const [focusKey, setFocusKey] = useState(0);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // mame-curator-1208: the list step asks the server whether a file starts as
  // a game list, so a wrong one is refused here, not after the last step.
  const datCheck = useMutation({
    mutationFn: (path: string) =>
      apiRequest(
        `/api/setup/dat-check?path=${encodeURIComponent(path)}`,
        DatCheckSchema,
      ),
  });

  const step = STEPS[stepIndex]!;
  const words = step.words;
  const chosen = answers[step.answer];
  const saving = patch.isPending;
  const readingList = patch.variables?.paths?.source_dat !== undefined;
  const checking = datCheck.isPending;
  const paths = config.data?.paths;

  // A choice moves focus to the heading, which says what was chosen. Cancel
  // leaves it to the picker, which gives it back to the button that opened it
  // (mame-curator-1206).
  const choose = (path: string) => {
    const answer = step.answer;
    setError(null);
    if (answer !== "source_dat") {
      setAnswers((prev) => ({ ...prev, [answer]: path }));
      setFocusKey((key) => key + 1);
      return;
    }
    datCheck.mutate(path, {
      onSuccess: ({ parses }) => {
        if (parses) setAnswers((prev) => ({ ...prev, [answer]: path }));
        else setError(strings.guide.setup.notAGameList);
      },
      onError: (err) => setError(apiErrorMessage(err)),
      onSettled: () => setFocusKey((key) => key + 1),
    });
  };

  const goTo = (index: number) => {
    setError(null);
    setStepIndex(index);
  };

  /** Say why a later run's save was refused, on the question it is about. */
  const showRefusal = (err: Error) => {
    const refused = err instanceof ApiError ? err.fields : [];
    const index = STEPS.findIndex(({ answer }) =>
      refused.some(({ loc }) => loc === `paths.${answer}`),
    );
    if (index >= 0) setStepIndex(index);
    setError(apiErrorMessage(err));
  };

  const finish = () => {
    const { source_roms, source_dat, dest_roms } = answers;
    if (!paths || !source_roms || !source_dat || !dest_roms) return;
    const given = { source_roms, source_dat, dest_roms };
    const changed = again && changedSetupPaths(paths, given);
    if (again && changed && Object.keys(changed).length === 0) {
      again.onDone(false);
      return;
    }
    if (dest_roms === source_roms) {
      setError(strings.guide.setup.sameFolder);
      return;
    }
    setError(null);
    if (again) {
      patch.mutate(
        { paths: changed },
        { onSuccess: () => again.onDone(true), onError: showRefusal },
      );
      return;
    }
    patch.mutate(
      { paths: firstSetupPaths(paths, given) },
      {
        onSuccess: (next) => {
          // The wizard changes no `server` setting, so here this means the save
          // left setup mode on: the game list did not load (spec 1145 §4.3).
          if (next.restart_required) {
            setAnswers((prev) => ({ ...prev, source_dat: undefined }));
            setStepIndex(LIST_STEP);
            setError(strings.guide.setup.notAGameList);
            return;
          }
          // Read the cache, not this render: the check can have its new answer
          // while React has not yet heard, and this page is about to leave.
          const check = queryClient.getQueryData<SetupCheck>([
            "setup",
            "check",
          ]);
          if (check?.setup_required) setError(strings.guide.loadFailed);
        },
        onError: (err) => setError(apiErrorMessage(err)),
      },
    );
  };

  return (
    <GuideStep
      heading={chosen === undefined ? words.heading : words.chosenHeading}
      stepNumber={stepIndex + 1}
      stepCount={STEPS.length}
      focusKey={focusKey}
      // A late list-check answer would land its alert on the step before.
      onBack={
        stepIndex > 0 && !saving && !checking
          ? () => goTo(stepIndex - 1)
          : undefined
      }
      exitLabel={
        again
          ? strings.guide.settings.toSettings
          : saving
            ? undefined
            : strings.guide.exit
      }
      exitTo={again ? "/settings" : undefined}
    >
      {again && stepIndex === 0 && (
        <p className="text-xl">{strings.guide.setupAgain.intro}</p>
      )}
      {chosen === undefined && <p className="text-xl">{words.help}</p>}
      {/* On the page before the choice, so a screen reader hears the first. */}
      <p role="status" className="break-words text-2xl font-medium">
        {chosen}
      </p>
      {again && chosen !== undefined && chosen === paths?.[step.answer] && (
        <p className="text-lg font-semibold">{strings.guide.settings.inUse}</p>
      )}
      {config.isError && (
        <p role="alert" className="text-xl text-destructive">
          {apiErrorMessage(config.error)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xl text-destructive">
          {error}
        </p>
      )}
      {/* On the page before the save, so a screen reader hears it. */}
      <p role="status" className="text-xl">
        {saving
          ? readingList
            ? strings.guide.setup.reading
            : strings.guide.settings.savingHeading
          : checking
            ? strings.guide.setup.checking
            : ""}
      </p>
      {chosen !== undefined && (
        <GuideAction
          primary
          busy={saving || checking}
          disabled={stepIndex === LAST_STEP && !paths}
          onClick={stepIndex === LAST_STEP ? finish : () => goTo(stepIndex + 1)}
        >
          {words.yes}
        </GuideAction>
      )}
      <GuideAction
        primary={chosen === undefined}
        busy={saving || checking}
        onClick={() => setBrowseOpen(true)}
      >
        {chosen === undefined ? words.choose : words.chooseAnother}
      </GuideAction>
      {browseOpen && (
        <FsBrowser
          open
          large
          simple
          onOpenChange={setBrowseOpen}
          onPick={choose}
          mode={step.answer === "source_dat" ? "file" : "directory"}
          // mame-curator-1208: the list step starts beside the list already
          // chosen, else in the games folder, where many keep it. The picker
          // draws only the rows near the window, so a big folder is fine.
          initialPath={
            step.answer === "source_dat"
              ? ((chosen && folderOf(chosen)) ?? answers.source_roms)
              : chosen
          }
        />
      )}
    </GuideStep>
  );
}
