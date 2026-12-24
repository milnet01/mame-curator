/**
 * mame-curator-1304 — the status stream plays whichever copy is current or
 * last, so after a restart of the app it can be another's.
 */
import { describe, expect, it } from "vitest";

import { serveCopySession, startedSession } from "./_copySessionFixtures";

serveCopySession();

describe("useCopySession when the stream turns to another copy", () => {
  it("counts its own as lost and takes none of the other's events", async () => {
    const { result, es, send } = await startedSession();

    send("job_started", { job_id: "job-999", files_total: 50 });

    expect(result.current.state).toMatchObject({
      jobId: "job-123",
      connection: "lost",
      filesTotal: 2,
    });
    expect(es.closed).toBe(true);
  });
});
