import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { action, order_id, token, utr, decision, admin_note } = await req.json();
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });

    if (action === "admin-list") {
      const bearer = req.headers.get("Authorization") || "";
      const accessToken = bearer.replace(/^Bearer\s+/i, "");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anonKey) return json({ error: "Admin service is temporarily unavailable (missing auth configuration)." }, 503);
      const publicClient = createClient(url, anonKey, { auth: { persistSession: false } });
      const { data: authData, error: authError } = await publicClient.auth.getUser(accessToken);
      if (authError || authData.user?.app_metadata?.role !== "admin")
        return json({ error: "Administrator access required. Sign in again to refresh your admin session." }, 403);
      const { data: orders, error } = await adminClient.from("premium_wish_orders")
        .select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return json({ orders: orders || [] });
    }

    if (action === "submit-reference") {
      if (typeof token !== "string" || typeof utr !== "string" || utr.trim().length < 6 || utr.trim().length > 80)
        return json({ error: "A valid order token and UTR are required." }, 400);
      const { data: order, error: lookupError } = await adminClient.from("premium_wish_orders")
        .select("id,status").eq("customer_token", token).maybeSingle();
      if (lookupError || !order) return json({ error: "Order not found." }, 404);
      if (order.status !== "awaiting_payment") return json({ error: "This order has already been submitted or processed." }, 409);
      const { data: updated, error } = await adminClient.from("premium_wish_orders")
        .update({ utr: utr.trim(), status: "pending_review", payment_submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", order.id).eq("status", "awaiting_payment").select("id").maybeSingle();
      if (error) throw error;
      if (!updated) return json({ error: "This order has already been submitted or processed. Refresh its tracking page for the latest status." }, 409);
      return json({ ok: true });
    }

    if (action === "status") {
      if (typeof token !== "string" || token.length < 20 || token.length > 100)
        return json({ error: "Invalid tracking link." }, 400);
      const { data: order, error } = await adminClient.from("premium_wish_orders")
        .select("order_code,status,created_at,payment_submitted_at,access_token,occasion")
        .eq("customer_token", token).maybeSingle();
      if (error || !order) return json({ error: "Order not found. Check that you are using the complete tracking link." }, 404);
      return json({ order: {
        order_code: order.order_code,
        status: order.status,
        created_at: order.created_at,
        payment_submitted_at: order.payment_submitted_at,
        occasion: order.occasion,
        access_token: order.status === "approved" ? order.access_token : null
      } });
    }

    if (action === "fetch") {
      if (typeof token !== "string") return json({ error: "Invalid wish link." }, 400);
      const { data: order, error } = await adminClient.from("premium_wish_orders")
        .select("recipient_name,sender_name,wish_message,story_answers,image_path,status,occasion")
        .eq("access_token", token).eq("status", "approved").maybeSingle();
      if (error || !order) return json({ error: "This wish link is invalid or not approved." }, 404);
      let image_url: string | null = null;
      if (order.image_path) {
        const { data, error: imageError } = await adminClient.storage.from("premium-wish-uploads")
          .createSignedUrl(order.image_path, 60 * 60 * 24 * 7);
        if (imageError) throw imageError;
        image_url = data.signedUrl;
      }
      return json({ wish: { recipient_name: order.recipient_name, sender_name: order.sender_name, wish_message: order.wish_message, story_answers: order.story_answers || {}, occasion: order.occasion, image_url } });
    }

    if (action === "review") {
      const bearer = req.headers.get("Authorization") || "";
      const accessToken = bearer.replace(/^Bearer\s+/i, "");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anonKey) return json({ error: "Admin service is temporarily unavailable." }, 503);
      const publicClient = createClient(url, anonKey, { auth: { persistSession: false } });
      const { data: authData, error: authError } = await publicClient.auth.getUser(accessToken);
      if (authError || authData.user?.app_metadata?.role !== "admin")
        return json({ error: "Administrator access required. Sign in again." }, 403);
      if (typeof order_id !== "string" || !["approved", "rejected"].includes(decision))
        return json({ error: "A valid order and review decision are required." }, 400);
      const { data: existing, error: lookupError } = await adminClient.from("premium_wish_orders")
        .select("id,status").eq("id", order_id).maybeSingle();
      if (lookupError) throw lookupError;
      if (!existing) return json({ error: "Order not found." }, 404);
      if (existing.status !== "pending_review")
        return json({ error: "Only payments awaiting review can be approved or rejected." }, 409);
      const now = new Date().toISOString();
      const update = decision === "approved"
        ? { status: "approved", access_token: crypto.randomUUID(), approved_at: now, admin_note: typeof admin_note === "string" ? admin_note.trim().slice(0, 1000) || null : null, updated_at: now }
        : { status: "rejected", admin_note: typeof admin_note === "string" ? admin_note.trim().slice(0, 1000) || "Payment not approved after review." : "Payment not approved after review.", updated_at: now };
      const { data: updated, error: updateError } = await adminClient.from("premium_wish_orders")
        .update(update).eq("id", order_id).eq("status", "pending_review").select("id,status").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return json({ error: "This order has already been reviewed. Refresh the admin page." }, 409);
      return json({ ok: true, status: updated.status });
    }

    if (action === "approved") {
      const bearer = req.headers.get("Authorization") || "";
      const accessToken = bearer.replace(/^Bearer\s+/i, "");
      const publicClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
      const { data: authData, error: authError } = await publicClient.auth.getUser(accessToken);
      if (authError || authData.user?.app_metadata?.role !== "admin") return json({ error: "Administrator access required." }, 403);
      if (typeof order_id !== "string") return json({ error: "Order ID required." }, 400);
      const { data: order, error } = await adminClient.from("premium_wish_orders").select("*")
        .eq("id", order_id).eq("status", "approved").maybeSingle();
      if (error || !order) return json({ error: "Approved order not found." }, 404);
      const apiKey = Deno.env.get("RESEND_API_KEY");
      const from = Deno.env.get("PREMIUM_WISH_FROM");
      const site = Deno.env.get("PREMIUM_WISH_SITE_URL") || "https://heycutu-app.vercel.app";
      if (!apiKey || !from) return json({ ok: true, email_sent: false, email_error: "Email notifications are not configured yet. The wish is approved and its private link is available in admin." });
      const wishUrl = site.replace(/\/$/, "") + "/premium-wish/?token=" + encodeURIComponent(order.access_token);
      const safeName = String(order.customer_name).replace(/[<>]/g, "");
      const emailHtml = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#38283a"><h1>Your HeyCutu wish is ready 💗</h1><p>Hi ${safeName},</p><p>Your payment has been manually approved. Your personalised wish page is ready.</p><p><a href="${wishUrl}" style="display:inline-block;background:#e85c91;color:white;padding:14px 22px;border-radius:24px;text-decoration:none">Open your premium wish</a></p><p>If the button does not work, copy this link:</p><p>${wishUrl}</p><p>With love,<br/>Team HeyCutu</p></div>`;
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [order.customer_email], subject: "Your HeyCutu premium wish is ready 💗", html: emailHtml }),
        });
        const result = await response.json();
        if (!response.ok) return json({ ok: true, email_sent: false, email_error: result.message || "Email provider rejected the message." });
        await adminClient.from("premium_wish_orders").update({ email_sent_at: new Date().toISOString() }).eq("id", order.id);
        return json({ ok: true, email_sent: true, email_id: result.id });
      } catch (mailError) {
        console.error("premium-wish-mailer email:", mailError);
        return json({ ok: true, email_sent: false, email_error: "The wish is approved, but email delivery failed. Copy the private wish link from admin." });
      }
    }
    if (action === "cleanup-expired") {
      // The cron job reads the original high-entropy token from Vault. Only its
      // SHA-256 digest is kept here; the plaintext token is never committed.
      const expectedDigest = "e64cbad0768f857fe8bc31196c874153101264dc5eab0a551c40bb5cab56ced3";
      if (typeof token !== "string" || token.length < 20 || token.length > 512)
        return json({ error: "Unauthorized cleanup request." }, 401);
      const tokenDigest = new Uint8Array(await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(token)
      ));
      const expectedBytes = new Uint8Array(expectedDigest.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)));
      let diff = tokenDigest.length ^ expectedBytes.length;
      for (let i = 0; i < Math.min(tokenDigest.length, expectedBytes.length); i++)
        diff |= tokenDigest[i] ^ expectedBytes[i];
      if (diff !== 0) return json({ error: "Unauthorized cleanup request." }, 401);

      // Preserve approved wishes and payment submissions awaiting manual review.
      // Only unpaid/abandoned and rejected requests expire after seven days.
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data: expired, error: listError } = await adminClient
        .from("premium_wish_orders")
        .select("id,image_path,status")
        .in("status", ["awaiting_payment", "rejected"])
        .lt("created_at", cutoff);
      if (listError) throw listError;
      const rows = expired || [];
      if (rows.length === 0)
        return json({ ok: true, deleted_orders: 0, deleted_images: 0, cutoff });

      const imagePaths = [...new Set(rows.map((row) => row.image_path).filter(
        (path): path is string => typeof path === "string" && path.length > 0
      ))];
      if (imagePaths.length > 0) {
        const { error: storageError } = await adminClient.storage
          .from("premium-wish-uploads").remove(imagePaths);
        if (storageError) throw storageError;
      }

      const ids = rows.map((row) => row.id);
      const { data: deleted, error: deleteError } = await adminClient
        .from("premium_wish_orders").delete().in("id", ids).select("id");
      if (deleteError) throw deleteError;
      return json({
        ok: true,
        deleted_orders: deleted?.length || 0,
        deleted_images: imagePaths.length,
        cutoff
      });
    }

    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    console.error("premium-wish-mailer:", error);
    return json({ error: error instanceof Error ? error.message : "Unexpected server error." }, 500);
  }
});
