/**
 * Every page, loaded when it is first opened, so the app starts with only the
 * shell.
 */
import { lazy } from "react";
import { reloadOnceIfMissing } from "@/lib/lazyPage";

export const LibraryPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/LibraryPage").then((m) => ({ default: m.LibraryPage })),
  ),
);
export const SessionsPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/SessionsPage").then((m) => ({ default: m.SessionsPage })),
  ),
);
export const ActivityPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/ActivityPage").then((m) => ({ default: m.ActivityPage })),
  ),
);
export const StatsPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/StatsPage").then((m) => ({ default: m.StatsPage })),
  ),
);
export const SettingsPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
  ),
);
export const HelpPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/HelpPage").then((m) => ({ default: m.HelpPage })),
  ),
);

export const GuidePage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/GuidePage").then((m) => ({ default: m.GuidePage })),
  ),
);

export const FixVersionRoute = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/FixVersionRoute").then((m) => ({
      default: m.FixVersionRoute,
    })),
  ),
);

export const SettingsGuidePage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/SettingsGuidePage").then((m) => ({
      default: m.SettingsGuidePage,
    })),
  ),
);

export const SetupAgainPage = lazy(
  reloadOnceIfMissing(() =>
    import("@/pages/SetupAgainPage").then((m) => ({
      default: m.SetupAgainPage,
    })),
  ),
);
