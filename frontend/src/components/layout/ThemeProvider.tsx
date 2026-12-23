import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { UiConfig } from "@/api/types";
import {
  ThemePreviewBar,
  ThemeProblem,
} from "@/components/layout/ThemePreviewBar";
import { useConfig, useConfigPatch } from "@/hooks/useConfig";
import {
  ThemePreviewContext,
  type ThemePreview,
} from "@/hooks/useThemePreview";
import { useThemes, useThemeSave } from "@/hooks/useThemes";
import { apiErrorMessage } from "@/lib/apiErrorToast";
import { returnFocus } from "@/lib/returnFocus";
import { applyTheme } from "@/lib/theme";
import { themeErrorText } from "@/lib/themeError";
import { strings } from "@/strings";

/** One theme being tried on, from its start until it is kept or put back. */
interface Session {
  /** Its own number, so a new session gets a new bar, clock and focus. */
  run: number;
  preview: ThemePreview;
  opener: HTMLElement | null;
}

/** A failure to tell the user, and where the focus goes when they close it. */
interface Problem {
  message: string;
  opener: HTMLElement | null;
}

/** To `opener`, or to the page itself once the user has left its page. */
function focusBack(opener: HTMLElement | null) {
  returnFocus(opener, document.getElementById("main"));
}

/**
 * Draws the page in the previewed theme, or else the saved one, and holds the
 * preview, so it lives on while the user looks at other pages
 * (mame-curator-1292 §4.5, §4.6).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const ui = useConfig().data?.ui;
  const themes = useThemes({ enabled: Boolean(ui?.custom_theme) });
  const save = useThemeSave();
  const patch = useConfigPatch({ quiet: true });
  const [session, setSession] = useState<Session | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // Read after an await, where `session` would be the value from before it.
  const current = useRef<Session | null>(null);
  const runs = useRef(0);
  // The choice to put back, while a new one is on its way to the server.
  const earlier = useRef<Pick<UiConfig, "custom_theme" | "theme"> | null>(null);

  // No theme for the chosen id, or no list yet: `ui.theme` holds its base.
  const chosen = themes.data?.themes.find((t) => t.id === ui?.custom_theme);
  const shown = session?.preview.theme ?? chosen?.theme ?? ui?.theme ?? "dark";
  useEffect(() => {
    applyTheme(shown);
  }, [shown]);

  const show = useCallback((next: Session | null) => {
    current.current = next;
    setSession(next);
    setKeeping(false);
  }, []);

  const start = useCallback(
    (preview: ThemePreview, opener: HTMLElement | null) => {
      setProblem(null);
      runs.current += 1;
      show({ run: runs.current, preview, opener });
    },
    [show],
  );

  const stop = useCallback(() => {
    const ending = current.current;
    if (!ending) return;
    // Only from the bar, or from nowhere: someone who has moved on to work
    // elsewhere on the page keeps their place when the time runs out.
    const focused = document.activeElement;
    const lost = !focused || focused === document.body;
    show(null);
    if (lost || barRef.current?.contains(focused)) focusBack(ending.opener);
  }, [show]);

  const goBack = () => {
    const opener = session?.opener ?? null;
    // Saves run in order, so this one lands after the choice being saved.
    if (earlier.current)
      patch.mutateAsync({ ui: earlier.current }).catch((err: unknown) =>
        setProblem({
          message: strings.themeFiles.putBackFailed(apiErrorMessage(err)),
          opener,
        }),
      );
    stop();
  };

  const keep = async (kept: Session) => {
    const { source, theme } = kept.preview;
    // Once the user has gone back or tried on another theme, this one's
    // outcome no longer matters to them.
    const abandoned = () => current.current !== kept;
    const fail = (message: string) => {
      if (abandoned()) return;
      stop();
      setProblem({ message, opener: kept.opener });
    };
    setKeeping(true);
    let id: string;
    if ("id" in source) {
      id = source.id;
      // Read again: it may have been deleted since, here or in another tab.
      const { data } = await themes.refetch();
      if (data && !data.themes.some((t) => t.id === id)) {
        fail(strings.themeFiles.gone(theme.name));
        return;
      }
    } else {
      try {
        id = (await save.mutateAsync(source.text)).id;
      } catch (err) {
        fail(strings.themeFiles.saveFailed(theme.name, themeErrorText(err)));
        return;
      }
    }
    if (abandoned()) return;
    earlier.current = {
      custom_theme: ui?.custom_theme ?? null,
      theme: ui?.theme ?? "dark",
    };
    try {
      await patch.mutateAsync({
        ui: { custom_theme: id, theme: theme.base },
      });
      if (!abandoned()) stop();
    } catch (err) {
      fail(strings.themeFiles.chooseFailed(theme.name, apiErrorMessage(err)));
      // The server may have saved the choice and lost the reply.
      void qc.invalidateQueries({ queryKey: ["config"] });
    } finally {
      earlier.current = null;
    }
  };

  const controls = useMemo(
    () => ({ shown, start, stop }),
    [shown, start, stop],
  );

  return (
    <ThemePreviewContext.Provider value={controls}>
      {children}
      {session && (
        <ThemePreviewBar
          key={session.run}
          ref={barRef}
          preview={session.preview}
          keeping={keeping}
          onKeep={() => void keep(session)}
          onGoBack={goBack}
        />
      )}
      {!session && problem && (
        <ThemeProblem
          message={problem.message}
          onClose={() => {
            setProblem(null);
            focusBack(problem.opener);
          }}
        />
      )}
    </ThemePreviewContext.Provider>
  );
}
