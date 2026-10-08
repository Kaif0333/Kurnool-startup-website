"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";

const applicationSchema = z.object({ geoSlug: z.string().trim().min(2).max(100), reason: z.string().trim().min(60).max(3000) });

export async function applyForAdmin(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/admin/apply?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("admin_application"))) redirect("/admin/apply?error=Please%20wait%20before%20submitting%20another%20application.");
  const parsed = applicationSchema.safeParse({ geoSlug: formData.get("geoSlug"), reason: formData.get("reason") });
  if (!parsed.success) redirect("/admin/apply?error=Tell%20us%20which%20place%20you%20want%20to%20serve%20and%20why.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_for_local_admin", { p_geo_slug: parsed.data.geoSlug, p_reason: parsed.data.reason });
  if (error) redirect(`/admin/apply?error=${encodeURIComponent(error.message)}`);
  redirect("/dashboard?message=Your%20local%20admin%20application%20has%20been%20submitted.");
}
