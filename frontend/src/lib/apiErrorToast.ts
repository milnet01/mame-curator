import { toast, type ExternalToast } from "sonner";

import { ApiError } from "@/api/client";
import { strings } from "@/strings";

/**
 * mame-curator-1190: an error stays until the user closes it. Sonner's
 * default of four seconds is too short to read at large text, and the
 * close button gives a keyboard user a way to dismiss it (Alt+T reaches
 * the toasts, then Tab). Success and info toasts keep the default.
 */
export const ERROR_TOAST: ExternalToast = {
  duration: Infinity,
  closeButton: true,
};

/**
 * Show an error toast that stays until closed.
 *
 * mame-curator-1202: the toast's id is its words, so the same error again
 * takes the place of the one on screen instead of stacking a second copy
 * that also stays. A different error still gets its own toast.
 */
export function toastError(title: string, options?: ExternalToast): void {
  const body = options?.description;
  const words = typeof body === "string" ? `${title}\n${body}` : title;
  toast.error(title, { ...ERROR_TOAST, id: `error:${words}`, ...options });
}

/**
 * A server outage fails many queries at once (the tile counts, games,
 * facets, config, sessions), and each would toast. Within this window a
 * repeat of the same `(code, detail)` is dropped. A repeat after it is
 * not, and `toastError`'s id makes it replace the toast already on screen.
 */
const DEDUP_WINDOW_MS = 1500;

/** One entry per distinct `(code, detail)` seen within the window. A detail
 *  can name a path or a game, so older entries are dropped on each call
 *  (mame-curator-1282). */
const lastSeen = new Map<string, number>();

function shouldSkipDuplicate(key: string): boolean {
  const now = Date.now();
  for (const [seen, at] of lastSeen) {
    if (now - at >= DEDUP_WINDOW_MS) lastSeen.delete(seen);
  }
  const last = lastSeen.get(key);
  if (last !== undefined && now - last < DEDUP_WINDOW_MS) {
    return true;
  }
  lastSeen.set(key, now);
  return false;
}

/**
 * Test-only (`@internal`): clear the dedup state so cases that exercise
 * the burst-suppression don't bleed across tests. Production code never
 * imports this — there's no UI path that needs to reset the window.
 */
export function _resetApiErrorToastDedupForTests(): void {
  lastSeen.clear();
}

/** Test-only (`@internal`): how many recent errors are remembered. */
export function _apiErrorToastDedupSizeForTests(): number {
  return lastSeen.size;
}

/** Why the server refused a setting: no page renders its field errors. */
function refusedSettingWords(err: ApiError): string {
  const plain: Record<string, string> = strings.errors.rejectedPath;
  return err.fields
    .map((f) => (f.type.startsWith("path_") && plain[f.loc]) || f.msg)
    .join(" ");
}

/** The words `toastApiError` would show, for a failure shown on the page. */
export function apiErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return strings.errors.genericTitle;
  if (err.code === "network") return strings.errors.networkBody;
  if (err.code === "config_invalid" && err.fields.length > 0) {
    return refusedSettingWords(err);
  }
  if (err.code === "copy_names_unknown" && err.fields.length > 0) {
    const names = err.fields.map((f) => f.msg).join(", ");
    return `${strings.errors.byCode.copy_names_unknown} ${names}`;
  }
  // mame-curator-1251 (RL-37): a code the catalogue lacks reads as undefined.
  const byCode: Partial<Record<string, string>> = strings.errors.byCode;
  return byCode[err.code] ?? err.detail;
}

/** The server's own words for a refusal, else `fallback`. For a form whose
 *  every refusal the server words for that form, where `apiErrorMessage`'s
 *  catalogue line would say less. */
export function apiErrorDetail(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.detail : fallback;
}

/** Show a failed request as an error toast, in `apiErrorMessage`'s words;
 *  a repeat inside `DEDUP_WINDOW_MS` is dropped. */
export function toastApiError(err: unknown): void {
  if (err instanceof ApiError) {
    if (err.code === "network") {
      if (shouldSkipDuplicate(`network::${err.detail}`)) return;
      toastError(strings.errors.networkTitle, {
        description: strings.errors.networkBody,
      });
      return;
    }
    if (shouldSkipDuplicate(`${err.code}::${err.detail}`)) return;
    toastError(apiErrorMessage(err));
    return;
  }
  // Non-ApiError: dedup on the generic key — same title for every
  // unmapped throw, so collapse the whole class to one toast per window.
  if (shouldSkipDuplicate("generic")) return;
  toastError(strings.errors.genericTitle);
}
