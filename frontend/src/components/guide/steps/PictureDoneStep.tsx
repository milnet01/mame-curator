import { GuideAction } from "@/components/guide/GuideAction";
import { GuideStep } from "@/components/guide/GuideStep";
import { useTellFailureIfLeft } from "@/components/guide/useTellFailureIfLeft";
import type { PictureChoice } from "@/api/types";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { pictureSrc } from "@/lib/pictureSrc";
import { strings } from "@/strings";

/** What happened to a picture choice: every screen after "Which picture?". */
export type PictureOutcome =
  | { kind: "saving" }
  | { kind: "done"; choice: PictureChoice | null }
  | { kind: "unchanged" }
  | { kind: "failed"; error: unknown; retry: () => void };

interface PictureDoneStepProps {
  name: string;
  outcome: PictureOutcome;
  onBack: () => void;
  back: unknown;
}

/**
 * mame-curator-1146 §4.6 step 3 and the screens beside it: done, already in
 * use, saving, and a failure screen like the version half's.
 */
export function PictureDoneStep({
  name,
  outcome,
  onBack,
  back,
}: PictureDoneStepProps) {
  useTellFailureIfLeft(outcome.kind === "saving");
  const exit = { exitLabel: strings.guide.fix.toLibrary, exitState: back };
  switch (outcome.kind) {
    case "saving":
      return (
        <GuideStep heading={strings.guide.fix.savingHeading} {...exit}>
          {null}
        </GuideStep>
      );
    case "done":
      return (
        <GuideStep
          heading={
            outcome.choice
              ? strings.guide.fix.picture.savedHeading
              : strings.guide.fix.picture.clearedHeading
          }
          {...exit}
        >
          <img
            src={pictureSrc({ short_name: name, picture: outcome.choice })}
            alt=""
            loading="lazy"
            className="w-full"
          />
        </GuideStep>
      );
    case "unchanged":
      return (
        <GuideStep
          heading={strings.guide.fix.picture.alreadyUsing}
          onBack={onBack}
          {...exit}
        >
          <p className="text-xl">{strings.guide.fix.nothingChanged}</p>
        </GuideStep>
      );
    case "failed":
      return (
        <GuideStep
          heading={strings.guide.fix.failedHeading}
          onBack={onBack}
          {...exit}
        >
          <p role="alert" className="text-xl text-destructive">
            {apiErrorMessage(outcome.error)}
          </p>
          <p className="text-xl">{strings.guide.fix.nothingChanged}</p>
          <GuideAction primary onClick={outcome.retry}>
            {strings.guide.fix.tryAgain}
          </GuideAction>
        </GuideStep>
      );
  }
}
