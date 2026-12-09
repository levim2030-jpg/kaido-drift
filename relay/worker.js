// Kaido Drift relay (Cloudflare Worker + Durable Object).
// One "room" per lobby code. The host and each player who can't connect directly open a secure
// WebSocket to the room; the room passes small game messages between them.
//   wss://<worker>/room/<CODE>?role=host
//   wss://<worker>/room/<CODE>?role=client&id=<rid>
// Players -> host: the text is passed on unchanged (it already says who it is from).
// Host -> one player: the host sends "<rid>|<text>" and the room delivers <text> to that player.
import { DurableObject } from "cloudflare:workers";

const CODE_RE = /^[A-Z2-9]{4,8}$/;
const RID_RE = /^r[a-z0-9]{2,16}$/;
const MAX_MSG = 16384;
const MAX_CLIENTS = 16;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/room\/([A-Za-z0-9]{4,8})$/);
    if (url.pathname === "/" || url.pathname === "/ping") {
      return new Response("Kaido Drift relay OK", { headers: { "content-type": "text/plain", "access-control-allow-origin": "*" } });
    }
    if (!m) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const code = m[1].toUpperCase();
    if (!CODE_RE.test(code)) return new Response("Bad code", { status: 400 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    return stub.fetch(request);
  },
};

export class Room extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    const role = url.searchParams.get("role");
    const id = url.searchParams.get("id") || "";
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    if (role === "host") {
      // a new host takes over the room (for example after a page reload)
      for (const old of this.ctx.getWebSockets("host")) { try { old.close(4000, "replaced"); } catch (e) {} }
      this.ctx.acceptWebSocket(server, ["host"]);
    } else if (role === "client" && RID_RE.test(id)) {
      if (this.ctx.getWebSockets().length > MAX_CLIENTS + 1) {
        this.ctx.acceptWebSocket(server, ["full"]);
        server.send('{"f":"host","l":"ctl","d":{"t":"full"}}');
        server.close(4002, "full");
        return new Response(null, { status: 101, webSocket: client });
      }
      for (const old of this.ctx.getWebSockets("c:" + id)) { try { old.close(4000, "replaced"); } catch (e) {} }
      this.ctx.acceptWebSocket(server, ["c:" + id]);
    } else {
      return new Response("Bad role", { status: 400 });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > MAX_MSG) return;
    const tags = this.ctx.getTags(ws);
    if (tags.includes("host")) {
      const bar = msg.indexOf("|");
      if (bar < 2 || bar > 20) return;
      const to = msg.slice(0, bar);
      for (const c of this.ctx.getWebSockets("c:" + to)) { try { c.send(msg.slice(bar + 1)); } catch (e) {} }
    } else {
      const tag = tags.find((t) => t.startsWith("c:"));
      if (!tag) return;
      for (const h of this.ctx.getWebSockets("host")) { try { h.send(msg); } catch (e) {} }
    }
  }

  async webSocketClose(ws) { this.gone(ws); }
  async webSocketError(ws) { this.gone(ws); }

  gone(ws) {
    const tags = this.ctx.getTags(ws);
    if (tags.includes("host")) {
      // tell everyone in the room that the host left
      if (this.ctx.getWebSockets("host").some((h) => h !== ws)) return;   // a newer host connection is still here
      for (const c of this.ctx.getWebSockets()) {
        if (c === ws) continue;
        try { c.send('{"f":"host","l":"ctl","d":{"t":"bye"}}'); c.close(1000, "host left"); } catch (e) {}
      }
    } else {
      const tag = tags.find((t) => t.startsWith("c:"));
      if (!tag) return;
      const rid = tag.slice(2);
      for (const h of this.ctx.getWebSockets("host")) {
        try { h.send(JSON.stringify({ f: rid, l: "ctl", d: { t: "bye" } })); } catch (e) {}
      }
    }
  }
}
