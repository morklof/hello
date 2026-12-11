import {createFileRoute} from "@tanstack/react-router";

// «Maestro-ээр нэвтрэх»: off to the door (src/server/maestro-signin.ts).
// A server route — the browser is redirected through it. Keep it.
export const Route = createFileRoute("/auth/maestro/start")({
  server: {handlers: {GET: async ({request}) =>
    (await import("../server/maestro-signin")).start(request)}},
});
