import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Stripe webhook handler.
// Stripe sends events here; we update the subscriptions table accordingly.
// Add STRIPE_WEBHOOK_SECRET to Supabase Edge Function secrets when Stripe is configured.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const stripeWebhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeWebhookSecret) {
    return err("Stripe not configured", 503);
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return err("Missing Stripe signature", 400);

  const body = await req.text();

  // Verify webhook signature
  const isValid = await verifyStripeSignature(body, signature, stripeWebhookSecret);
  if (!isValid) return err("Invalid signature", 400);

  const event = JSON.parse(body);
  const supabase = supabaseAdmin();

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const sub = event.data.object;
      const userId = sub.metadata?.user_id;
      if (!userId) break;

      await supabase.from("subscriptions").upsert(
        {
          user_id: userId,
          plan_type: sub.metadata?.plan_type === "premium" ? "PREMIUM" : "FREE",
          status: stripeStatusToInternal(sub.status),
          started_at: new Date(sub.start_date * 1000).toISOString(),
          expires_at: sub.current_period_end
            ? new Date(sub.current_period_end * 1000).toISOString()
            : null,
          payment_provider: "stripe",
          provider_subscription_id: sub.id,
          stripe_customer_id: sub.customer,
        },
        { onConflict: "provider_subscription_id" }
      );
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object;
      await supabase
        .from("subscriptions")
        .update({ status: "CANCELLED" })
        .eq("provider_subscription_id", sub.id);
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object;
      await supabase
        .from("subscriptions")
        .update({ status: "PAST_DUE" })
        .eq("provider_subscription_id", invoice.subscription);
      break;
    }
  }

  return json({ received: true });
});

function stripeStatusToInternal(stripeStatus: string): string {
  const map: Record<string, string> = {
    active: "ACTIVE",
    canceled: "CANCELLED",
    past_due: "PAST_DUE",
    unpaid: "PAST_DUE",
    incomplete_expired: "EXPIRED",
  };
  return map[stripeStatus] ?? "ACTIVE";
}

async function verifyStripeSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const parts = Object.fromEntries(
      signature.split(",").map((p) => p.split("=") as [string, string])
    );
    const timestamp = parts["t"];
    const expectedSig = parts["v1"];

    const signedPayload = `${timestamp}.${payload}`;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(signedPayload));
    const computedSig = Array.from(new Uint8Array(sigBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return computedSig === expectedSig;
  } catch {
    return false;
  }
}
