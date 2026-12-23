import { Toaster } from "@/components/ui/sonner";
import { useThemePreview } from "@/hooks/useThemePreview";
import { baseOf } from "@/lib/theme";

/** The toasts, light or dark as the page is. Sonner knows only those two, and
 *  every built-in theme but Light is a dark one. */
export function AppToaster() {
  const base = baseOf(useThemePreview().shown);
  return <Toaster theme={base === "light" ? "light" : "dark"} />;
}
