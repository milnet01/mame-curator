import { type ChildProcess } from "node:child_process";
import { once } from "node:events";
import net from "node:net";

/** For the specs that start a server of their own (mame-curator-1291). */

/** A port nothing is listening on, so a spec never talks to another server. */
export async function freePort(): Promise<number> {
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address() as net.AddressInfo;
  probe.close();
  await once(probe, "close");
  return port;
}

const gone = (server: ChildProcess) =>
  server.exitCode !== null || server.signalCode !== null;

/** Waits for `server` to answer, and fails at once if it has stopped. */
export async function serverUp(server: ChildProcess, base: string) {
  // A failed spawn is reported below, not as an unhandled "error" event.
  server.on("error", () => {});
  for (let i = 0; i < 120; i++) {
    if (server.pid === undefined || gone(server))
      throw new Error(`the spec's server stopped (${server.exitCode})`);
    try {
      if ((await fetch(`${base}/api/setup/check`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("the spec's server did not start");
}

export async function stopServer(server?: ChildProcess) {
  if (!server || server.pid === undefined || gone(server)) return;
  const stopped = once(server, "exit");
  server.kill();
  await stopped;
}
