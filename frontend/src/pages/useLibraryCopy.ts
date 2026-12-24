/**
 * The Library's dry run and copy, the lock that stops two starting, and
 * what a copy's end does to the cart (mame-curator-1234, CR-09-12: out of
 * `useLibraryController.ts`, over its size cap).
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { DryRunReport } from "@/api/types";
import { type CartItem, type UseCartResult } from "@/hooks/useCart";
import { type useConfig } from "@/hooks/useConfig";
import { useCopySession } from "@/hooks/useCopySession";
import { useDryRun } from "@/hooks/useDryRun";
import { useValidateCart } from "@/hooks/useValidateCart";
import { toastApiError, toastError } from "@/lib/apiErrorToast";
import { copyOutcome } from "@/lib/copyOutcome";
import { copyRequest } from "@/lib/copyRequest";
import {
  forgetLibraryCopy,
  libraryCopyJob,
  readLibraryCopy,
  saveLibraryCopy,
} from "@/lib/libraryCopy";
import { strings } from "@/strings";

/** The name a cart entry is copied under: the version chosen for it. */
const nameSent = (item: CartItem) => item.chosenVariant ?? item.shortName;

export function useLibraryCopy(
  cart: UseCartResult,
  config: ReturnType<typeof useConfig>,
) {
  const [dryRunReport, setDryRunReport] = useState<DryRunReport | null>(null);
  const dryRun = useDryRun();
  const validateCart = useValidateCart();
  const copySession = useCopySession(libraryCopyJob);
  // FP24-N: Copy and Dry run are off while a copy is checked, started or
  // running, so a double-click cannot start two. mame-curator-1234 (CR-09-6):
  // and while a dry run is out, whose window would offer Copy again.
  const copyLocked =
    dryRun.isPending ||
    validateCart.isPending ||
    copySession.isStarting ||
    copySession.state !== null;

  // What is checked is what is sent: the server refuses a whole copy or dry
  // run over a name it does not hold, so a stale variant is dropped and said
  // first. `then` gets the cart entries left and the names to send.
  const checkCart = (then: (entries: CartItem[], names: string[]) => void) => {
    if (cart.items.length === 0) return;
    const asked = new Set(cart.items.map((i) => i.shortName));
    validateCart.mutate(
      { short_names: cart.items.map(nameSent) },
      {
        onSuccess: ({ missing, setupRequired }) => {
          // With no game list, every name is "missing" and none of them has
          // gone. Taking them out would empty the saved cart.
          if (setupRequired) {
            toastError(strings.errors.byCode.copy_setup_required);
            return;
          }
          const gone = new Set(missing);
          // mame-curator-1304: the cart as it is now, so a game removed while
          // the check ran is not sent.
          const now = cart.read().filter((i) => asked.has(i.shortName));
          if (missing.length > 0) {
            toast.warning(
              strings.library.cart.validateDroppedToast(missing.length),
            );
            for (const item of now) {
              if (gone.has(nameSent(item))) cart.remove(item.shortName);
            }
          }
          const entries = now.filter((i) => !gone.has(nameSent(i)));
          if (entries.length > 0) then(entries, entries.map(nameSent));
        },
        onError: toastApiError,
      },
    );
  };

  // P15: dry-run reads from cart.items (with chosenVariant substitution).
  const handleDryRun = () =>
    checkCart((_entries, names) =>
      dryRun.mutate(copyRequest(names), {
        onSuccess: setDryRunReport,
        onError: toastApiError,
      }),
    );

  const handleCopy = () =>
    checkCart((entries, names) => {
      // Remembered only once started: a refused start leaves an earlier copy
      // running, and its end takes out what that one was sent.
      copySession
        .startAsync(copyRequest(names))
        .then(
          ({ job_id }) => saveLibraryCopy({ jobId: job_id, sent: entries }),
          toastApiError,
        );
    });

  // P15 D9: what a copy's end does to the cart, per config.ui.cart_clear_on_copy,
  // and whether the modal still has anything to say. A lost stream's outcome is
  // not known, so it does neither. Waits for the config: until it loads, the
  // user may be one who chose `never`.
  // FP24-T: this must fire only when the copy's outcome or the clear policy
  // changes. `cart` and `copySession` are left out of the dep array on
  // purpose: with them in, a game added after a copy would re-run it for the
  // same outcome and empty the cart again.
  const copyEnd = copySession.state ? copyOutcome(copySession.state) : null;
  const clearPolicy = config.data?.ui.cart_clear_on_copy;
  useEffect(() => {
    if (
      !clearPolicy ||
      !copyEnd ||
      copyEnd === "active" ||
      copyEnd === "lost"
    ) {
      return;
    }
    // mame-curator-1158: a copy taken up may be the guide's, whose end is no
    // reason to empty the cart. The end takes out what that copy was sent, not
    // games added meanwhile (mame-curator-1282), nor one whose version has
    // been changed since, which was not copied (mame-curator-1303).
    const mine = readLibraryCopy();
    if (mine && mine.jobId === copySession.state?.jobId) {
      if (
        clearPolicy === "always" ||
        (clearPolicy === "on_success" && copyEnd === "complete")
      ) {
        const now = new Map(cart.read().map((i) => [i.shortName, nameSent(i)]));
        cart.removeAll(
          mine.sent
            .filter(
              (i) => (now.get(i.shortName) ?? nameSent(i)) === nameSent(i),
            )
            .map((i) => i.shortName),
        );
      }
      // Settled: coming back to the Library must not do this again.
      forgetLibraryCopy();
    }
    // mame-curator-1164: warnings stay on screen until the user closes them.
    const reported = Boolean(copySession.state?.endWarnings?.warnings.length);
    const warned = reported || (copySession.state?.warnings.length ?? 0) > 0;
    // Any other end leaves the window open on how the copy ended: what went
    // wrong (partial, failed), the warnings, a stopped copy unless the
    // policy is `always`, or, under `never`, the finished copy.
    if (copyEnd === "complete" && clearPolicy !== "never" && !warned) {
      toast.success(strings.guide.copying.finishedHeading);
      copySession.reset();
    } else if (copyEnd === "stopped" && clearPolicy === "always" && !reported) {
      copySession.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copyEnd, clearPolicy]);

  return {
    dryRunReport,
    setDryRunReport,
    copyLocked,
    copySession,
    handleDryRun,
    handleCopy,
  };
}
