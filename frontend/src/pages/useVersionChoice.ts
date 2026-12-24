import { useState } from "react";
import { toast } from "sonner";

import type { Alternatives, OverridePostRequest } from "@/api/types";
import { useForgetChoices, useOverride } from "@/hooks/useAlternatives";
import type { UseCartResult } from "@/hooks/useCart";
import { toastApiError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

/** The warning is a long sentence, and it needs reading: the default is 4 s. */
const WARNING_MS = 15_000;

/** mame-curator-1146: a caller that says the outcome on screen, not in a
 *  pop-up message, as the version guide does. */
export interface VersionChoiceReport {
  /** `unusable` names the saved choices the warnings are about. */
  onSaved: (warnings: string[], unusable: string[]) => void;
  onFailed: (error: unknown) => void;
}

/**
 * mame-curator-1149: what choosing a version does after the server answers.
 *
 * `useOverride` waits for the game list to reload, so the page already shows
 * the choice when the message appears and `focusCard` can be found.
 */
// mame-curator-1303: it hangs on each call's own promise, not on `mutate`'s
// callbacks, which React Query drops once the page has gone and runs only for
// the latest call. The cart would then send the old version.
export function useVersionChoice(
  cart: UseCartResult,
  initialFocus: string | null = null,
) {
  const override = useOverride();
  const forget = useForgetChoices();
  // mame-curator-1189: the warning's way out, so it stops coming back.
  // mame-curator-1304: on the call's own promise, as the choice is below: the
  // warning's button outlives the page.
  const forgetOld = (unusable: string[]) =>
    forget
      .mutateAsync(unusable)
      .then(
        () => toast.success(strings.library.overrideForgotten(unusable.length)),
        toastApiError,
      );
  // The chosen version's card, which replaces the one that had focus; or the
  // card the version guide sent back (mame-curator-1196).
  const [focusCard, setFocusCard] = useState<string | null>(initialFocus);

  const chooseVersion = (
    req: OverridePostRequest,
    family: Alternatives,
    report?: VersionChoiceReport,
  ) => {
    override.mutateAsync(req).then(({ warnings, unusable }) => {
      // A cart entry is saved under whichever version was on show when added.
      // The version it was added as is no other version (mame-curator-1282).
      const names = new Set(family.items.map((game) => game.short_name));
      const [kept, ...extra] = cart
        .read()
        .map((item) => item.shortName)
        .filter((name) => names.has(name));
      if (kept !== undefined) {
        cart.setVariant(kept, req.winner === kept ? undefined : req.winner);
      }
      // A family can have two entries, if its card changed between adds.
      // Both would now send the same version.
      if (extra.length > 0) cart.removeAll(extra);
      setFocusCard(req.winner);
      if (report) {
        report.onSaved(warnings, unusable);
        return;
      }
      // mame-curator-1234 (RR-09-3): the message is about older choices, so
      // it counts `unusable`, as the version guide's page does.
      if (unusable.length > 0) {
        toast.warning(
          strings.library.overrideOldChoicesUnusable(unusable.length),
          {
            duration: WARNING_MS,
            action: {
              label: strings.library.overrideForgetOld(unusable.length),
              onClick: () => void forgetOld(unusable),
            },
          },
        );
        return;
      }
      const chosen = family.items.find((g) => g.short_name === req.winner);
      toast.success(
        strings.library.overrideApplied(chosen?.description ?? req.winner),
      );
    }, report?.onFailed ?? toastApiError);
  };

  return { chooseVersion, focusCard, clearFocusCard: () => setFocusCard(null) };
}
