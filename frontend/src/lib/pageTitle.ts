import { useEffect } from "react";
import { PAGES } from "@/components/layout/pages";
import { strings } from "@/strings";

/** Names the tab, and what a screen reader says, after the page shown. */
export function usePageTitle(pathname: string): void {
  const page = PAGES.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const name = pathname.startsWith("/fix/")
    ? strings.pageTitle.fix
    : (page?.label ?? strings.nav.library);
  useEffect(() => {
    document.title = strings.pageTitle.of(name);
  }, [name]);
}
