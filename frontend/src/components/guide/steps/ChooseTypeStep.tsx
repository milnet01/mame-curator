import { useState } from "react";
import { GuideAction } from "../GuideAction";
import { GuideStep } from "../GuideStep";
import { MissingFileNote } from "../MissingFileNote";
import { useFacets } from "@/hooks/useFacets";
import { useMissingFiles } from "@/hooks/useMissingFiles";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { kindsOf, mainTypes } from "@/lib/gameTypes";
import { strings } from "@/strings";

interface ChooseTypeStepProps {
  stepNumber: number;
  stepCount: number;
  onBack: () => void;
  onChoose: (genre: string) => void;
}

/** mame-curator-1294: one list held every kind of every type, hundreds of
 *  buttons. So the main type first, then every kind of it or just one. */
export function ChooseTypeStep({
  stepNumber,
  stepCount,
  onBack,
  onChoose,
}: ChooseTypeStepProps) {
  const facets = useFacets();
  const missing = useMissingFiles();
  const [type, setType] = useState<string | null>(null);
  const genres = facets.data?.genres ?? [];

  if (type !== null) {
    return (
      <GuideStep
        heading={strings.guide.chooseType.kindHeading(type)}
        stepNumber={stepNumber}
        stepCount={stepCount}
        onBack={() => setType(null)}
        exitLabel={strings.guide.exit}
      >
        <GuideAction primary onClick={() => onChoose(type)}>
          {strings.guide.chooseType.every(type)}
        </GuideAction>
        {kindsOf(type, genres).map(({ genre, label }) => (
          <GuideAction key={genre} onClick={() => onChoose(genre)}>
            {label}
          </GuideAction>
        ))}
      </GuideStep>
    );
  }

  const { games, others } = mainTypes(genres);
  const choose = (next: string) =>
    kindsOf(next, genres).length > 1 ? setType(next) : onChoose(next);
  const button = (name: string) => (
    <GuideAction key={name} onClick={() => choose(name)}>
      {name}
    </GuideAction>
  );
  return (
    <GuideStep
      heading={strings.guide.chooseType.heading}
      stepNumber={stepNumber}
      stepCount={stepCount}
      onBack={onBack}
      exitLabel={strings.guide.exit}
    >
      {facets.isPending && <p className="text-xl">{strings.guide.loading}</p>}
      {facets.isError && (
        <p role="alert" className="text-xl text-destructive">
          {apiErrorMessage(facets.error)}
        </p>
      )}
      {facets.isSuccess && genres.length === 0 && (
        <p className="text-xl">{strings.guide.chooseType.none}</p>
      )}
      {missing.catver && <MissingFileNote file="lists" startsOver />}
      {games.map(button)}
      {others.length > 0 && (
        <p className="mt-4 text-xl">{strings.guide.chooseType.others}</p>
      )}
      {others.map(button)}
    </GuideStep>
  );
}
