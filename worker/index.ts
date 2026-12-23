// API for the listening box: POST /api/extract { text } → { tasks: Draft[] }.
// The story goes to Workers AI and nowhere else: this Worker neither stores nor logs it.
// Static files are served by Workers Static Assets before this code runs.
import { MAX_TEXT, MIN_TEXT, parseModelJson, sanitizeDrafts } from "../src/extract";
import { SYSTEM_PROMPT, userMessage } from "./prompt";

export const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/api/extract") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return json({ error: "method" }, 405);

    const { success } = await env.EXTRACT_LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "local" });
    if (!success) return json({ error: "rate" }, 429);

    const body = await request.json<{ text?: unknown }>().catch(() => null);
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_TEXT) : "";
    if (text.length < MIN_TEXT) return json({ error: "short" }, 400);

    try {
      const out = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage(text) },
        ],
        max_tokens: 1500,
        temperature: 0.1,
      });
      const raw = parseModelJson((out as { response?: unknown }).response);
      if (!raw) return json({ error: "ai" }, 502);
      return json({ tasks: sanitizeDrafts(raw, text) });
    } catch {
      // Quota reached, model error or unreadable JSON: the page falls back to manual entry.
      return json({ error: "ai" }, 502);
    }
  },
} satisfies ExportedHandler<Env>;
