import { GuideAction } from "../GuideAction";
import { GuideStep } from "../GuideStep";
import { MissingFileNote } from "../MissingFileNote";
import { useMissingFiles } from "@/hooks/useMissingFiles";
import { strings } from "@/strings";

interface ChooseGroupStepProps {
  stepNumber: number;
  stepCount: number;
  onBack: () => void;
  onChoose: (tileId: string) => void;
}

export function ChooseGroupStep({
  stepNumber,
  stepCount,
  onBack,
  onChoose,
}: ChooseGroupStepProps) {
  const missing = useMissingFiles();
  return (
    <GuideStep
      heading={strings.guide.chooseGroup.heading}
      stepNumber={stepNumber}
      stepCount={stepCount}
      onBack={onBack}
      exitLabel={strings.guide.exit}
    >
      {missing.catver && <MissingFileNote file="lists" startsOver />}
      {strings.library.featured.tiles.map((tile) => (
        <GuideAction key={tile.id} onClick={() => onChoose(tile.id)}>
          {tile.title}
        </GuideAction>
      ))}
    </GuideStep>
  );
}
