/**
 * What takes keyboard focus when `item` is about to leave its list: the button
 * in or at the next item, else the previous one, else `fallback`. Without it
 * focus drops to the top of the page (WCAG 2.4.3).
 */
export function focusNeighbour(
  item: Element | null,
  fallback: HTMLElement | null,
): HTMLElement | null {
  const sibling = item?.nextElementSibling ?? item?.previousElementSibling;
  const button = sibling?.matches("button")
    ? sibling
    : sibling?.querySelector("button");
  return button instanceof HTMLElement ? button : fallback;
}
