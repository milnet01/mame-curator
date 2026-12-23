import { cn } from "@/lib/utils";
import { strings } from "@/strings";
import type { JobEndWarnings } from "@/api/jobEndWarnings";

/** What a finished or stopped copy reported, and how many more there are than
 *  the server sent. Draws nothing when there are none. */
export function CopyEndWarnings({
  ended,
  className,
  scrolls = false,
}: {
  ended: JobEndWarnings | undefined;
  className?: string;
  /** For a window that does not scroll: the list does instead, so a long one
   *  cannot push the buttons off the screen. */
  scrolls?: boolean;
}) {
  if (!ended || ended.warnings.length === 0) return null;
  const more = ended.warnings_total - ended.warnings.length;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <p role="status">{strings.copy.endWarningsLead}</p>
      <ul
        aria-label={strings.copy.endWarningsLead}
        // A list that scrolls takes a Tab stop, so the keyboard can scroll it.
        tabIndex={scrolls ? 0 : undefined}
        className={cn(
          "list-disc pl-6 break-words",
          scrolls && "max-h-[25vh] overflow-y-auto",
        )}
      >
        {ended.warnings.map((warning, index) => (
          <li key={index}>{warning}</li>
        ))}
      </ul>
      {more > 0 && <p>{strings.copy.endWarningsMore(more)}</p>}
    </div>
  );
}
