import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { ThemeChoice } from "@/components/library/ThemeChoice";
import { Button } from "@/components/ui/button";
import { useThemePreview } from "@/hooks/useThemePreview";
import { useThemeCheck, useThemeDelete, useThemes } from "@/hooks/useThemes";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { loadFailed } from "@/lib/queryFailure";
import { themeErrorText } from "@/lib/themeError";
import { strings } from "@/strings";
import type { SavedTheme } from "@/api/types";

// The server's limit too (api/themes.py); checked here before the file is read.
const MAX_FILE_BYTES = 16 * 1024;

/** Settings → Interface: choose, import and delete themes (mame-curator-1292). */
export function ThemeSection() {
  const importRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const themes = useThemes();
  const check = useThemeCheck();
  const remove = useThemeDelete();
  const preview = useThemePreview();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<SavedTheme | null>(null);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared, so the same file, edited, can be picked again.
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (file.size > MAX_FILE_BYTES) {
      setError(strings.themeFiles.tooBig);
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setError(strings.themeFiles.unreadable);
      return;
    }
    try {
      const { theme, warnings, replaces } = await check.mutateAsync(text);
      preview.start(
        { theme, warnings, replaces, source: { text } },
        importRef.current,
      );
    } catch (err) {
      setError(themeErrorText(err));
    }
  };

  const handleDelete = ({ id, theme }: SavedTheme) => {
    setError(null);
    remove.mutate(id, {
      // The pressed Delete button has gone with its theme.
      onSuccess: () => importRef.current?.focus(),
      onError: (err) =>
        setError(
          strings.themeFiles.deleteFailed(theme.name, apiErrorMessage(err)),
        ),
    });
  };

  return (
    <section aria-labelledby="theme-heading" className="flex flex-col gap-3">
      <h2 id="theme-heading" className="font-semibold">
        {strings.themeFiles.heading}
      </h2>
      <p className="text-sm text-muted-foreground">
        {strings.themeFiles.blurb}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <ThemeChoice />
        {/* aria-disabled, not disabled, so the button keeps the focus. */}
        <Button
          ref={importRef}
          variant="outline"
          size="sm"
          aria-disabled={check.isPending || undefined}
          onClick={() => {
            if (!check.isPending) inputRef.current?.click();
          }}
        >
          {strings.themeFiles.import}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label={strings.themeFiles.import}
          onChange={(event) => void handleFile(event)}
        />
        <Button variant="outline" size="sm" asChild>
          <a href="/api/themes/starter" download="my-theme.json">
            {strings.themeFiles.starter}
          </a>
        </Button>
      </div>
      <Link to="/help?topic=06-themes" className="self-start text-sm underline">
        {strings.themeFiles.help}
      </Link>
      {error && (
        <p
          role="alert"
          className="text-sm text-destructive [overflow-wrap:anywhere]"
        >
          {error}
        </p>
      )}

      {!themes.data && loadFailed(themes) && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <p>{strings.themeFiles.loadFailed}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void themes.refetch()}
          >
            {strings.common.retry}
          </Button>
        </div>
      )}
      {themes.data && themes.data.themes.length > 0 && (
        <>
          <h3 id="your-themes" className="text-sm font-medium">
            {strings.themeFiles.yourThemes}
          </h3>
          <ul aria-labelledby="your-themes" className="flex flex-col gap-2">
            {themes.data.themes.map((saved) => (
              <li
                key={saved.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {saved.theme.name}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={strings.themeFiles.delete(saved.theme.name)}
                  onClick={() => setPending(saved)}
                >
                  {strings.themeFiles.deleteShort}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {pending && (
        <ConfirmationDialog
          open
          onOpenChange={(open) => {
            if (!open) setPending(null);
          }}
          title={strings.themeFiles.confirmDeleteTitle}
          description={strings.themeFiles.confirmDelete(pending.theme.name)}
          actionLabel={strings.themeFiles.delete(pending.theme.name)}
          onConfirm={() => handleDelete(pending)}
        />
      )}
    </section>
  );
}
