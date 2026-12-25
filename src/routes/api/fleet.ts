import { createFileRoute } from "@tanstack/react-router";
import { relayFleet } from "@/lib/fleet-relay";

export const Route = createFileRoute("/api/fleet")({
  server: {
    handlers: {
      GET: ({ request }) => relayFleet(request),
      POST: ({ request }) => relayFleet(request),
    },
  },
});
