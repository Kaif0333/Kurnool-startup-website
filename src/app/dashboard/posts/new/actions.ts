"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";

const postSchema = z.object({
  type: z.enum(["update", "ask", "opportunity", "event_note"]),
  title: z.string().trim().min(4).max(180),
  body: z.string().trim().min(20).max(5000),
});

export async function submitPost(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/dashboard/posts/new?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("community_post"))) redirect("/dashboard/posts/new?error=Please%20wait%20before%20sharing%20another%20update.");
  const parsed = postSchema.safeParse({ type: formData.get("type"), title: formData.get("title"), body: formData.get("body") });
  if (!parsed.success) redirect("/dashboard/posts/new?error=Please%20add%20a%20clear%20title%20and%20some%20useful%20context.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_community_post", { p_type: parsed.data.type, p_title: parsed.data.title, p_body: parsed.data.body, p_organization_id: null });
  if (error) redirect(`/dashboard/posts/new?error=${encodeURIComponent(error.message)}`);
  redirect("/community?message=Your%20update%20is%20live.");
}
