"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertImageBatch, getImages, uploadPublicImage } from "@/lib/media/upload";

const groupSchema = z.object({
  name: z.string().trim().min(3).max(120),
  summary: z.string().trim().min(12).max(280),
  description: z.string().trim().max(5000),
  location: z.string().trim().min(1).max(80),
  policy: z.enum(["open", "approval", "invite_only"]),
});

export async function submitGroup(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/dashboard/groups/new?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("group_draft"))) redirect("/dashboard/groups/new?error=Please%20wait%20before%20creating%20another%20group.");
  const parsed = groupSchema.safeParse({ name: formData.get("name"), summary: formData.get("summary"), description: formData.get("description"), location: formData.get("location"), policy: formData.get("policy") });
  if (!parsed.success) redirect("/dashboard/groups/new?error=Please%20check%20the%20group%20details.");
  const cover = getImages(formData, "coverImage")[0];
  const gallery = getImages(formData, "galleryImages");
  try {
    assertImageBatch([...(cover ? [cover] : []), ...gallery]);
  } catch (imageError) {
    redirect(`/dashboard/groups/new?error=${encodeURIComponent(imageError instanceof Error ? imageError.message : "Please check your images.")}`);
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/sign-in?error=Please%20sign%20in%20before%20creating%20a%20group.");
  const { data: groupId, error } = await supabase.rpc("create_group_draft", { p_name: parsed.data.name, p_summary: parsed.data.summary, p_description: parsed.data.description, p_geo_slug: parsed.data.location, p_membership_policy: parsed.data.policy });
  if (error) redirect(`/dashboard/groups/new?error=${encodeURIComponent(error.message)}`);
  if (groupId) {
    const files = [...(cover ? [cover] : []), ...gallery];
    for (const [index, file] of files.entries()) {
      try {
        const path = await uploadPublicImage(supabase, authData.user.id, `groups/${groupId}`, file);
        const { error: mediaError } = await supabase.rpc("attach_group_media", { p_group_id: groupId, p_storage_path: path, p_alt_text: `${parsed.data.name} group image`, p_kind: index === 0 && cover ? "cover" : "gallery", p_sort_order: index });
        if (mediaError) throw new Error(mediaError.message);
      } catch (uploadError) {
        redirect(`/dashboard?message=${encodeURIComponent(`Your group draft is ready, but ${uploadError instanceof Error ? uploadError.message : "one image could not be added"}`)}`);
      }
    }
  }
  if (!groupId) redirect("/dashboard/groups/new?error=We%20could%20create%20your%20group%20draft.");
  const { error: submissionError } = await supabase.rpc("submit_group_for_review", { p_group_id: groupId });
  if (submissionError) redirect(`/dashboard?message=${encodeURIComponent(`Your group draft is saved, but it could not be submitted: ${submissionError.message}`)}`);
  revalidatePath("/admin");
  revalidatePath("/steward");
  redirect("/dashboard?message=Your%20group%20is%20now%20with%20a%20local%20reviewer.");
}
