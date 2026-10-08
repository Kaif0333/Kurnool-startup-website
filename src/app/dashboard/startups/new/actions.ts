"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertImageBatch, getImages, uploadPublicImage } from "@/lib/media/upload";

const startupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  pitch: z.string().trim().min(10).max(240),
  description: z.string().trim().max(5000),
  stage: z.string().trim().max(80),
  location: z.string().trim().min(1).max(80),
});

export async function submitStartup(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/dashboard/startups/new?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("startup_draft"))) redirect("/dashboard/startups/new?error=Please%20wait%20before%20creating%20another%20draft.");
  const parsed = startupSchema.safeParse({
    name: formData.get("name"),
    pitch: formData.get("pitch"),
    description: formData.get("description"),
    stage: formData.get("stage"),
    location: formData.get("location"),
  });
  if (!parsed.success) redirect("/dashboard/startups/new?error=Please%20check%20the%20startup%20details.");
  const cover = getImages(formData, "coverImage")[0];
  const gallery = getImages(formData, "galleryImages");
  try {
    assertImageBatch([...(cover ? [cover] : []), ...gallery]);
  } catch (imageError) {
    redirect(`/dashboard/startups/new?error=${encodeURIComponent(imageError instanceof Error ? imageError.message : "Please check your images.")}`);
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/sign-in?error=Please%20sign%20in%20before%20adding%20a%20startup.");
  const { data: organizationId, error } = await supabase.rpc("create_organization_draft", {
    p_name: parsed.data.name,
    p_pitch: parsed.data.pitch,
    p_description: parsed.data.description,
    p_stage: parsed.data.stage,
    p_hq_geo_slug: parsed.data.location,
  });
  if (error) redirect(`/dashboard/startups/new?error=${encodeURIComponent(error.message)}`);
  if (organizationId) {
    const files = [...(cover ? [cover] : []), ...gallery];
    for (const [index, file] of files.entries()) {
      try {
        const path = await uploadPublicImage(supabase, authData.user.id, `organizations/${organizationId}`, file);
        const { error: mediaError } = await supabase.rpc("attach_organization_media", { p_organization_id: organizationId, p_storage_path: path, p_alt_text: `${parsed.data.name} visual`, p_kind: index === 0 && cover ? "cover" : "gallery", p_sort_order: index });
        if (mediaError) throw new Error(mediaError.message);
      } catch (uploadError) {
        redirect(`/dashboard?message=${encodeURIComponent(`Your startup draft is ready, but ${uploadError instanceof Error ? uploadError.message : "one image could not be added"}`)}`);
      }
    }
  }
  if (!organizationId) redirect("/dashboard/startups/new?error=We%20could%20create%20your%20startup%20draft.");
  const { error: submissionError } = await supabase.rpc("submit_organization_for_review", { p_organization_id: organizationId });
  if (submissionError) redirect(`/dashboard?message=${encodeURIComponent(`Your startup draft is saved, but it could not be submitted: ${submissionError.message}`)}`);
  revalidatePath("/admin");
  revalidatePath("/steward");
  redirect("/dashboard?message=Your%20startup%20is%20now%20with%20a%20local%20reviewer.");
}
