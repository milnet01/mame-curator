/**
 * mame-curator-1249 (CR-08-4): the cart's size, for the cart bar.
 *
 * Asks `POST /api/games/validate`, which sums the size of the games that
 * still exist, each once. Keyed under `games`, so a reloaded game list asks
 * again; the last answer stays shown while a changed cart is asked about.
 */
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { ValidateResponseSchema, type ValidateResponse } from "@/api/types";
import type { CartItem } from "./useCart";

/** The chosen versions' total size in bytes; `undefined` for an empty cart
 *  or before the first answer. */
export function useCartSize(items: CartItem[]): number | undefined {
  const names = items.map((item) => item.chosenVariant ?? item.shortName);
  const size = useQuery({
    queryKey: ["games", "cart-size", names],
    queryFn: () =>
      apiRequest<ValidateResponse>(
        "/api/games/validate",
        ValidateResponseSchema,
        { method: "POST", body: { short_names: names } },
      ),
    enabled: names.length > 0,
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });
  return names.length > 0 ? size.data?.total_bytes : undefined;
}
