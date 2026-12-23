import type { ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { usePictureCandidates } from "@/hooks/usePicture";

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.unstubAllGlobals();
});

// mame-curator-1291: each read asks rate-limited sites again.
it("does not ask for the pictures again when the window regains focus", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 500 }));
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => usePictureCandidates("pacman", true), {
    wrapper,
  });
  await waitFor(() => expect(result.current.isError).toBe(true));
  const before = fetchMock.mock.calls.length;
  const onFocus = vi.spyOn(client.getQueryCache(), "onFocus");

  act(() => focusManager.setFocused(false));
  act(() => focusManager.setFocused(true));
  // Every refetch for a focus has begun once this has returned.
  await waitFor(() => expect(onFocus).toHaveReturned());

  expect(client.isFetching()).toBe(0);
  expect(fetchMock.mock.calls.length).toBe(before);
});
