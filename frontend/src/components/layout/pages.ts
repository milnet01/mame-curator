/**
 * mame-curator-1251 (RR-08-7): the app's pages, once. The header's links
 * and "More" menu (`AppShell`) and the command palette's "Go to" items
 * (`App.tsx`) are built from this list; each `path` also needs its
 * `<Route>` in `App.tsx`, which `__tests__/pages.test.ts` checks.
 */
import {
  Activity,
  BarChart,
  BookOpen,
  Compass,
  Layers,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { strings } from "@/strings";

export interface AppPage {
  /** The command palette item's id is `go-<id>`. */
  id: string;
  path: string;
  /** The header's words for it. */
  label: string;
  /** The command palette's words for it. */
  goTo: string;
  icon: LucideIcon;
  /** In the header itself, or under its "More" menu. */
  menu: "header" | "more";
  /** Lit only on this exact path, not on paths below it. */
  end?: boolean;
}

export const PAGES: readonly AppPage[] = [
  {
    id: "start-here",
    path: "/start",
    label: strings.guide.nav.startHere,
    goTo: strings.guide.nav.goStartHere,
    icon: Compass,
    menu: "header",
  },
  {
    id: "library",
    path: "/",
    label: strings.nav.library,
    goTo: strings.cmdK.goTo.library,
    icon: Layers,
    menu: "header",
    end: true,
  },
  {
    id: "sessions",
    path: "/sessions",
    label: strings.nav.sessions,
    goTo: strings.cmdK.goTo.sessions,
    icon: Layers,
    menu: "more",
  },
  {
    id: "activity",
    path: "/activity",
    label: strings.nav.activity,
    goTo: strings.cmdK.goTo.activity,
    icon: Activity,
    menu: "more",
  },
  {
    id: "stats",
    path: "/stats",
    label: strings.nav.stats,
    goTo: strings.cmdK.goTo.stats,
    icon: BarChart,
    menu: "more",
  },
  {
    id: "settings",
    path: "/settings",
    label: strings.nav.settings,
    goTo: strings.cmdK.goTo.settings,
    icon: Settings,
    menu: "header",
  },
  {
    id: "help",
    path: "/help",
    label: strings.nav.help,
    goTo: strings.cmdK.goTo.help,
    icon: BookOpen,
    menu: "header",
  },
];
