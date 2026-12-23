/** Focuses `opener` if it is still on the page, otherwise `fallback`. */
export function returnFocus(
  opener: Element | null,
  fallback: HTMLElement | null = null,
) {
  const target =
    opener instanceof HTMLElement && opener.isConnected ? opener : fallback;
  target?.focus();
}
