import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { GuideAction } from "../GuideAction";
import { GuideStep } from "../GuideStep";
import { MissingFileNote } from "../MissingFileNote";
import { useGames } from "@/hooks/useGames";
import { useMissingFiles } from "@/hooks/useMissingFiles";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import {
  fetchGameNames,
  guideQueryFor,
  type GuideSelection,
} from "@/lib/fetchGameNames";
import { strings } from "@/strings";

interface WhatThatFindsStepProps {
  selection: GuideSelection;
  stepNumber: number;
  stepCount: number;
  onBack: () => void;
  onNames: (names: string[]) => void;
}

export function WhatThatFindsStep({
  selection,
  stepNumber,
  stepCount,
  onBack,
  onNames,
}: WhatThatFindsStepProps) {
  const navigate = useNavigate();
  const missing = useMissingFiles();
  const query = guideQueryFor(selection);
  const countQuery = useGames({ ...query, page: 1, pageSize: 1 });
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nameFetch = useRef<AbortController | null>(null);

  // INV-5: leaving this step ends its fetch, so a list the user backed out of
  // cannot pull them forward or become the one that is copied.
  useEffect(() => () => nameFetch.current?.abort(), []);

  // The names are fetched here, so they are the ones the user acts on.
  const copyThese = async () => {
    setError(null);
    setProgress([0, countQuery.data?.total ?? 0]);
    nameFetch.current = new AbortController();
    try {
      onNames(
        await fetchGameNames(
          query,
          (done, total) => setProgress([done, total]),
          nameFetch.current.signal,
        ),
      );
    } catch (err) {
      // An abort lands here too, but only after unmount, where these do nothing.
      setError(apiErrorMessage(err));
      setProgress(null);
    }
  };

  const total = countQuery.data?.total;
  const heading =
    total === undefined
      ? countQuery.isError
        ? strings.guide.loadFailed
        : strings.guide.finds.loadingHeading
      : strings.guide.finds.heading(
          total,
          strings.guide.size(countQuery.data?.total_bytes ?? 0),
        );

  return (
    <GuideStep
      heading={heading}
      stepNumber={stepNumber}
      stepCount={stepCount}
      onBack={onBack}
      exitLabel={strings.guide.exit}
    >
      {countQuery.isError && (
        <p role="alert" className="text-xl text-destructive">
          {apiErrorMessage(countQuery.error)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xl text-destructive">
          {error}
        </p>
      )}
      {progress && (
        <p role="status" className="text-xl">
          {strings.guide.finds.gettingList(progress[0], progress[1])}
        </p>
      )}
      {total !== undefined && total > 0 && (
        <>
          {missing.listxml && <MissingFileNote file="listxml" startsOver />}
          <GuideAction
            primary
            onClick={() => void copyThese()}
            busy={progress !== null}
          >
            {strings.guide.finds.copyThese}
          </GuideAction>
          <GuideAction
            onClick={() =>
              navigate("/", { state: { guideSelection: selection } })
            }
          >
            {strings.guide.finds.lookThrough}
          </GuideAction>
        </>
      )}
    </GuideStep>
  );
}
