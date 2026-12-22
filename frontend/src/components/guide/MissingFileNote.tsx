import { GuideAction } from "./GuideAction";
import { strings } from "@/strings";

const NOTES = {
  listxml: {
    text: strings.guide.missing.listxml,
    action: strings.guide.missing.addListxml,
    to: "/settings?tab=paths",
  },
  languages: {
    text: strings.guide.missing.languages,
    action: strings.guide.missing.getLists,
    to: "/settings?tab=updates",
  },
  lists: {
    text: strings.guide.missing.lists,
    action: strings.guide.missing.getLists,
    to: "/settings?tab=updates",
  },
};

/** What a missing helper file changes, and the way to the Settings tab that adds it. */
export function MissingFileNote({
  file,
  startsOver,
}: {
  file: keyof typeof NOTES;
  /** Past the first step, where leaving loses the answers given so far. */
  startsOver?: boolean;
}) {
  const { text, action, to } = NOTES[file];
  return (
    <>
      <p className="text-xl">{text}</p>
      {startsOver && (
        <p className="text-xl">{strings.guide.missing.startsOver}</p>
      )}
      <GuideAction to={to}>{action}</GuideAction>
    </>
  );
}
