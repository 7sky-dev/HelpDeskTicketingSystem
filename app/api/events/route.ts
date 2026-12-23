// ponytail: Global in-memory SSE subscriber set -> upgrade to Redis Pub/Sub if deploying to multi-instance cluster

import { getUserWithFreshRole } from "@/lib/auth-server";
import { HEADER, isInternalToken } from "@/lib/internal-auth";

type Controller = ReadableStreamDefaultController<Uint8Array>;

declare global {
  var __sseClients: Set<Controller> | undefined;
}

if (!globalThis.__sseClients) {
  globalThis.__sseClients = new Set<Controller>();
}

const clients = globalThis.__sseClients;

const EVENTS = ["ticket_created", "ticket_claimed", "ticket_updated", "ticket_deleted", "message_added", "audit_log"];

// Every open dashboard receives every event, whatever its role, so send only the ticket id.
// Clients then refetch through the REST routes, which check permissions.
export function broadcastEvent(event: string, ticketId: number | null) {
  const encoder = new TextEncoder();
  const payload = `event: ${event}\ndata: ${JSON.stringify({ ticketId })}\n\n`;
  const bytes = encoder.encode(payload);

  for (const client of clients) {
    try {
      client.enqueue(bytes);
    } catch {
      clients.delete(client);
    }
  }
}

// GET /api/events - Connect SSE stream
export async function GET(request: Request) {
  const user = await getUserWithFreshRole(request);
  if (!user) return Response.json({ message: "Unauthorized." }, { status: 401 });

  const encoder = new TextEncoder();
  let controllerRef: Controller;

  const stream = new ReadableStream({
    start(controller) {
      controllerRef = controller;
      clients.add(controller);
      controller.enqueue(encoder.encode(`event: connected\ndata: {}\n\n`));
    },
    cancel() {
      if (controllerRef) clients.delete(controllerRef);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

// POST /api/events - Trigger event broadcast from the bot daemon only
export async function POST(request: Request) {
  if (!isInternalToken(request.headers.get(HEADER))) {
    return Response.json({ message: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!EVENTS.includes(body?.event) || !Number.isInteger(body?.ticketId)) {
    return Response.json({ message: "Invalid payload." }, { status: 400 });
  }

  broadcastEvent(body.event, body.ticketId);
  return Response.json({ success: true });
}
