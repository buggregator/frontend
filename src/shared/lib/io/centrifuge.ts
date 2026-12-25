import { useProfileStore } from "../../stores";
import { createGetToken, followToken } from "./connection-token";
import { WS_URL } from "./constants";
import { guardHandler } from "./guard-handler";
import { createLiveClient, type LiveClient } from "./live-client";
import { logger } from "./logger";

const LOGGED = ['connected', 'publication', 'disconnected', 'error'] as const

// One connection per page load.
let live: LiveClient | undefined

const open = (): LiveClient => {
  // With auth on the server refuses a connect without the token.
  // Created after the router's auth check, so a stored token is loaded.
  const profileStore = useProfileStore();
  const client = createLiveClient(async () => {
    const { Centrifuge } = await import("centrifuge");
    const centrifuge = new Centrifuge(WS_URL, {
      getToken: createGetToken(() => profileStore.token),
    });
    followToken(centrifuge, () => profileStore.token);
    return centrifuge;
  });

  // Every handler is guarded: an exception in one would stop the client
  // for good (centrifuge-js 5.8).
  LOGGED.forEach((event) => client.on(event, guardHandler(event, (ctx: unknown) => logger([event, ctx]))));
  return client;
}

export const useCentrifuge = (): { centrifuge: LiveClient } => ({ centrifuge: (live ??= open()) })
