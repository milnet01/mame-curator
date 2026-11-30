import type { CopyJobRequest } from "@/api/types";

/**
 * The dry run and copy request the Library and the guide both send. `APPEND`
 * adds to an existing playlist; CANCEL made the server refuse every copy once
 * one existed (mame-curator-1148).
 */
export function copyRequest(names: string[]): CopyJobRequest {
  return {
    selected_names: names,
    conflict_strategy: "APPEND",
    append_decisions: {},
  };
}
