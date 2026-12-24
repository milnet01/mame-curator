import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { Button } from "@/components/ui/button";
import type { ThemePreview } from "@/hooks/useThemePreview";
import { strings } from "@/strings";

const PREVIEW_SECONDS = 60;
const LAST_CALL_SECONDS = 20;

/* Black on white whatever the page is drawn in: `data-theme` sets the colours
   again here, below the page's own (mame-curator-1292 INV-13). Above the
   toasts, and still clickable while a dialog has switched the page off. */
const BAR =
  "pointer-events-auto fixed inset-x-0 bottom-0 z-[1000000000] max-h-[60dvh] overflow-y-auto border-t-2 border-foreground bg-background px-4 pt-4 text-foreground";
// The outline variant's hover text colour is for its own hover fill, not this.
const STRONG =
  "bg-foreground text-background hover:bg-foreground/85 hover:text-background";

interface ThemePreviewBarProps {
  ref: RefObject<HTMLDivElement | null>;
  preview: ThemePreview;
  /** Keep was pressed and is being saved: the clock stops, and only Go back
   *  still works, in case the save never ends. */
  keeping: boolean;
  onKeep: () => void;
  /** Also called when the time runs out. */
  onGoBack: () => void;
}

export function ThemePreviewBar({
  ref,
  preview,
  keeping,
  onKeep,
  onGoBack,
}: ThemePreviewBarProps) {
  const id = useId();
  const goBackRef = useRef<HTMLButtonElement>(null);
  const { left, extensions, extend } = useCountdown(keeping, onGoBack);

  useRoomBelow(ref);
  useEffect(() => goBackRef.current?.focus({ preventScroll: true }), []);

  let announcement = "";
  if (left <= LAST_CALL_SECONDS)
    announcement = strings.themeFiles.preview.lastCall(LAST_CALL_SECONDS);
  else if (extensions > 0)
    announcement = strings.themeFiles.preview.extended(PREVIEW_SECONDS);

  const { theme, warnings, replaces } = preview;
  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-about`}
      data-theme="light"
      className={BAR}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onGoBack();
      }}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3">
        <div className="flex flex-col gap-1 [overflow-wrap:anywhere]">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {strings.themeFiles.preview.title(theme.name)}
          </h2>
          <p id={`${id}-about`}>
            {strings.themeFiles.preview.about(PREVIEW_SECONDS)}
            {replaces && ` ${strings.themeFiles.preview.replaces(theme.name)}`}
          </p>
          {warnings.length > 0 && (
            <div>
              <p>{strings.themeFiles.preview.hardToRead}</p>
              <ul className="list-disc pl-6">
                {warnings.map((w) => (
                  <li key={`${w.text} ${w.on}`}>
                    {strings.themeFiles.preview.warning(w.text, w.on, w.ratio)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="font-medium tabular-nums">
            {keeping
              ? strings.themeFiles.preview.saving
              : strings.themeFiles.preview.secondsLeft(left)}
          </p>
          <p role="status" className="sr-only">
            {/* The key makes each press of More time a new announcement. */}
            <span key={extensions}>
              {keeping ? strings.themeFiles.preview.saving : announcement}
            </span>
          </p>
        </div>
        <div className="sticky bottom-0 flex flex-wrap gap-2 bg-background py-4">
          <BarButton busy={keeping} className={STRONG} onClick={onKeep}>
            {strings.themeFiles.preview.keep}
          </BarButton>
          <BarButton ref={goBackRef} onClick={onGoBack}>
            {strings.themeFiles.preview.goBack}
          </BarButton>
          <BarButton busy={keeping} onClick={extend}>
            {strings.themeFiles.preview.moreTime}
          </BarButton>
        </div>
      </div>
    </div>
  );
}

/** A failure that outlives the preview, wherever in the app the user now is. */
export function ThemeProblem({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useRoomBelow(ref);
  return (
    <div ref={ref} data-theme="light" className={BAR}>
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 pb-4">
        <p role="alert" className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {message}
        </p>
        <BarButton onClick={onClose}>{strings.themeFiles.close}</BarButton>
      </div>
    </div>
  );
}

/** Leaves room under the page for the bar, so nothing on the page is stuck
 *  behind it. AppShell and index.css use the height. */
function useRoomBelow(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty("--theme-bar", `${bar.offsetHeight}px`),
    );
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--theme-bar");
    };
  }, [ref]);
}

/** aria-disabled, not disabled, so a pressed button keeps the focus. */
function BarButton({
  ref,
  busy = false,
  className,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement>;
  busy?: boolean;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      ref={ref}
      variant="outline"
      className={className}
      aria-disabled={busy || undefined}
      onClick={() => {
        if (!busy) onClick();
      }}
    >
      {children}
    </Button>
  );
}

/** Seconds left, by the clock: a tab in the background ticks late. */
function useCountdown(stopped: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(PREVIEW_SECONDS);
  const [extensions, setExtensions] = useState(0);
  const deadline = useRef<number | null>(null);

  const tick = useEffectEvent(() => {
    const ms = (deadline.current ?? 0) - Date.now();
    if (ms <= 0) onEnd();
    else setLeft(Math.ceil(ms / 1000));
  });

  useEffect(() => {
    if (stopped) return;
    deadline.current ??= Date.now() + PREVIEW_SECONDS * 1000;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [stopped]);

  const extend = () => {
    deadline.current = Date.now() + PREVIEW_SECONDS * 1000;
    setLeft(PREVIEW_SECONDS);
    setExtensions((n) => n + 1);
  };

  return { left, extensions, extend };
}
