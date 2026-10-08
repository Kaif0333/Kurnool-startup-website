import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";

const limits = {
  sign_in: { limit: 8, window: 60 * 10 },
  sign_up: { limit: 5, window: 60 * 60 },
  event_draft: { limit: 8, window: 60 * 60 },
  startup_draft: { limit: 8, window: 60 * 60 },
  community_post: { limit: 12, window: 60 * 60 },
  group_draft: { limit: 6, window: 60 * 60 },
  event_rsvp: { limit: 8, window: 60 * 60 },
  admin_application: { limit: 3, window: 60 * 60 * 24 },
} as const;

export async function enforceRateLimit(action: keyof typeof limits) {
  if (!hasSupabaseEnv()) return true;
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const subject = forwardedFor ?? requestHeaders.get("x-real-ip") ?? "unknown";
  const configuredNamespace = process.env.RATE_LIMIT_NAMESPACE;
  if (!configuredNamespace && process.env.NODE_ENV === "production") {
    throw new Error("Rate limiting is not configured. Set RATE_LIMIT_NAMESPACE before accepting requests.");
  }
  const secret = configuredNamespace ?? "kurnool-community-local";
  const subjectHash = createHash("sha256").update(`${secret}:${subject}`).digest("hex");
  const config = limits[action];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_action: action,
    p_subject_hash: subjectHash,
    p_limit: config.limit,
    p_window_seconds: config.window,
  });
  if (error) {
    // Fail closed on a configured production database; do not silently disable abuse controls.
    throw new Error("We could not validate this request. Please try again shortly.");
  }
  return data === true;
}
