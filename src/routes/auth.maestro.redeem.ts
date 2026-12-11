import {createFileRoute} from "@tanstack/react-router";

// The preview's frame trades the popup's one-time code for its own session.
// Keep it.
export const Route = createFileRoute("/auth/maestro/redeem")({
  server: {handlers: {
    GET  : async ({request}) =>
      (await import("../server/maestro-signin")).redeem(request),
    POST : async ({request}) =>
      (await import("../server/maestro-signin")).redeem(request),
  }},
});
