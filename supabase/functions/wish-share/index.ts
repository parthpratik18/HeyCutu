import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function clean(value: unknown, max = 120): string {
  return typeof value === "string" ? value.trim().replace(/[\u0000-\u001f]/g, "").slice(0, max) : "";
}
function slugPart(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function prefixFor(type: string, payload: Record<string, unknown>): string {
  if (type === "birthday") return "happy_birthday";
  if (type === "anniversary") return "happy_anniversary";
  if (type === "valentines") return "happy_valentines";
  const event = slugPart(clean(payload.event_title, 40) || clean(payload.event_slug, 40) || "festival");
  return event.includes("christmas") ? "merry_christmas" : "happy_" + event;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const body = await req.json();
    const action = body?.action;
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Wish sharing is temporarily unavailable." }, 503);
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });

    if (action === "create") {
      const type = clean(body?.wish_type, 24);
      const payload = body?.payload;
      if (!["birthday", "anniversary", "festival", "valentines"].includes(type) ||
          !payload || typeof payload !== "object" || Array.isArray(payload))
        return json({ error: "Invalid wish details." }, 400);
      const recipient = clean(payload.recipient_name, 60);
      if (!recipient) return json({ error: "Add the recipient's name first." }, 400);
      const encoded = JSON.stringify(payload);
      if (encoded.length > 8000) return json({ error: "This wish is too long to share." }, 413);

      const base = (prefixFor(type, payload) + "_" + slugPart(recipient)).slice(0, 80).replace(/_+$/g, "");
      if (!/^[a-z0-9_]{3,80}$/.test(base)) return json({ error: "Could not create a safe sharing link." }, 400);

      let slug = base;
      const { data: existing, error: lookupError } = await db.from("shared_wishes")
        .select("slug").eq("slug", slug).maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) slug = (base.slice(0, 71).replace(/_+$/g, "") + "_" + crypto.randomUUID().slice(0, 8)).slice(0, 80);

      const { error: insertError } = await db.from("shared_wishes").insert({ slug, wish_type: type, payload });
      if (insertError) throw insertError;
      return json({ ok: true, slug });
    }

    if (action === "get") {
      const slug = clean(body?.slug, 80);
      if (!/^[a-z0-9_]{3,80}$/.test(slug)) return json({ error: "Invalid wish link." }, 400);
      const { data, error } = await db.from("shared_wishes")
        .select("slug,wish_type,payload,created_at").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "This wish link could not be found." }, 404);
      return json({ wish: data });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    console.error("wish-share:", error);
    return json({ error: error instanceof Error ? error.message : "Could not process wish link." }, 500);
  }
});
