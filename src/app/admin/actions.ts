"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";

const decisionSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(1500),
});

const contentDecisionSchema = z.object({
  submissionId: z.string().uuid(),
  kind: z.enum(["event", "startup", "group"]),
  decision: z.enum(["publish", "reject"]),
  note: z.string().trim().max(1500),
});

export async function reviewAdminApplication(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/admin?error=Supabase%20is%20not%20configured%20yet.");
  const parsed = decisionSchema.safeParse({
    applicationId: formData.get("applicationId"),
    decision: formData.get("decision"),
    note: formData.get("note"),
  });
  if (!parsed.success) redirect("/admin?error=The%20review%20details%20were%20not%20valid.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/sign-in?error=Please%20sign%20in%20to%20review%20applications.");
  const { error } = await supabase.rpc("review_admin_application", {
    p_application_id: parsed.data.applicationId,
    p_approve: parsed.data.decision === "approve",
    p_note: parsed.data.note || null,
    p_expires_at: null,
  });
  if (error) redirect(`/admin?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin");
  revalidatePath("/steward");
  redirect(`/admin?message=${parsed.data.decision === "approve" ? "The%20local%20admin%20grant%20is%20active." : "The%20application%20was%20declined."}`);
}

export async function reviewContentSubmission(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/admin?error=Supabase%20is%20not%20configured%20yet.");
  const parsed = contentDecisionSchema.safeParse({
    submissionId: formData.get("submissionId"),
    kind: formData.get("kind"),
    decision: formData.get("decision"),
    note: formData.get("note"),
  });
  if (!parsed.success) redirect("/admin?error=The%20content%20review%20details%20were%20not%20valid.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/sign-in?error=Please%20sign%20in%20to%20review%20submissions.");

  const procedure = {
    event: "review_event_submission",
    startup: "review_organization_submission",
    group: "review_group_submission",
  }[parsed.data.kind];
  const parameter = {
    event: "p_event_id",
    startup: "p_organization_id",
    group: "p_group_id",
  }[parsed.data.kind];
  const { error } = await supabase.rpc(procedure, {
    [parameter]: parsed.data.submissionId,
    p_decision: parsed.data.decision,
    p_note: parsed.data.note || null,
  });
  if (error) redirect(`/admin?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin");
  revalidatePath("/steward");
  revalidatePath("/");
  if (parsed.data.kind === "event") {
    revalidatePath("/events");
    revalidatePath("/events/[slug]", "page");
  } else if (parsed.data.kind === "startup") {
    revalidatePath("/startups");
    revalidatePath("/startups/[slug]", "page");
    revalidatePath("/people/[handle]", "page");
  } else {
    revalidatePath("/groups");
    revalidatePath("/groups/[slug]", "page");
    revalidatePath("/people/[handle]", "page");
  }
  revalidatePath("/sitemap.xml");
  const noun = parsed.data.kind === "startup" ? "startup" : parsed.data.kind;
  redirect(`/admin?message=${encodeURIComponent(parsed.data.decision === "publish" ? `The ${noun} is now live.` : `The ${noun} submission was declined.`)}`);
}
