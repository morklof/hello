import {createFileRoute} from "@tanstack/react-router";

// The door sends the person back here (MAESTRO_SSO_REDIRECT_PATH). Keep it.
export const Route = createFileRoute("/auth/maestro/callback")({
  server: {handlers: {GET: async ({request}) =>
    (await import("../server/maestro-signin")).callback(request)}},
});
