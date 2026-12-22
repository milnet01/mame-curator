import { GuideAction } from "../GuideAction";
import { GuideStep } from "../GuideStep";
import { MissingFileNote } from "../MissingFileNote";
import { useMissingFiles } from "@/hooks/useMissingFiles";
import { strings } from "@/strings";

interface WhichGamesStepProps {
  onEverything: () => void;
  onGroup: () => void;
  onType: () => void;
}

export function WhichGamesStep({
  onEverything,
  onGroup,
  onType,
}: WhichGamesStepProps) {
  const missing = useMissingFiles();
  return (
    <GuideStep
      heading={strings.guide.which.heading}
      stepNumber={1}
      exitLabel={strings.guide.exit}
    >
      {/* First, because opening Settings ends the guide and its answers. */}
      {missing.listxml && <MissingFileNote file="listxml" />}
      {missing.anyReferenceFile && <MissingFileNote file="lists" />}
      <GuideAction onClick={onEverything}>
        {strings.guide.which.everything}
      </GuideAction>
      <GuideAction onClick={onGroup}>{strings.guide.which.group}</GuideAction>
      <GuideAction onClick={onType}>{strings.guide.which.type}</GuideAction>
    </GuideStep>
  );
}
