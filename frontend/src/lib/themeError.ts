import { ApiError } from "@/api/client";
import { apiErrorDetail, apiErrorMessage } from "@/lib/apiErrorToast";

/** Why a theme was refused: the server names the line of the file to fix. */
export function themeErrorText(err: unknown): string {
  return err instanceof ApiError && err.code === "theme_invalid"
    ? apiErrorDetail(err, "")
    : apiErrorMessage(err);
}
