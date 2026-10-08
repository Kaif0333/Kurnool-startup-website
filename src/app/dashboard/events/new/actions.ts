"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertImageBatch, getImages, uploadPublicImage } from "@/lib/media/upload";

const eventSchema = z.object({
  title: z.string().trim().min(4).max(120),
  description: z.string().trim().min(30).max(4000),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  endsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  timezone: z.string().min(3).max(64),
  venue: z.string().trim().min(3).max(160),
  location: z.string().trim().min(3).max(300),
  capacity: z.coerce.number().int().min(2).max(10000),
});

export async function submitEvent(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/dashboard/events/new?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("event_draft"))) redirect("/dashboard/events/new?error=Please%20wait%20before%20creating%20another%20draft.");
  const parsed = eventSchema.safeParse({
    title: formData.get("title"), description: formData.get("description"), startsAt: formData.get("startsAt"), endsAt: formData.get("endsAt"), timezone: formData.get("timezone"), venue: formData.get("venue"), location: formData.get("location"), capacity: formData.get("capacity"),
  });
  if (!parsed.success) redirect("/dashboard/events/new?error=Please%20check%20the%20event%20details%20and%20time%20range.");
  const cover = getImages(formData, "coverImage")[0];
  const gallery = getImages(formData, "galleryImages");
  try {
    assertImageBatch([...(cover ? [cover] : []), ...gallery]);
  } catch (imageError) {
    redirect(`/dashboard/events/new?error=${encodeURIComponent(imageError instanceof Error ? imageError.message : "Please check your images.")}`);
  }
  const offset = parsed.data.timezone === "Asia/Kolkata" ? "+05:30" : "Z";
  const startsAt = new Date(`${parsed.data.startsAt}:00${offset}`);
  const endsAt = new Date(`${parsed.data.endsAt}:00${offset}`);
  if (Number.isNaN(startsAt.valueOf()) || Number.isNaN(endsAt.valueOf()) || startsAt >= endsAt) redirect("/dashboard/events/new?error=Please%20check%20the%20event%20details%20and%20time%20range.");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/sign-in?error=Please%20sign%20in%20before%20hosting%20an%20event.");
  const { data: eventId, error } = await supabase.rpc("create_event_draft", {
    p_title: parsed.data.title, p_description: parsed.data.description, p_starts_at: startsAt.toISOString(), p_ends_at: endsAt.toISOString(), p_timezone: parsed.data.timezone, p_venue_name: parsed.data.venue, p_location: parsed.data.location, p_capacity: parsed.data.capacity,
  });
  if (error) redirect(`/dashboard/events/new?error=${encodeURIComponent(error.message)}`);
  if (eventId) {
    const files = [...(cover ? [cover] : []), ...gallery];
    for (const [index, file] of files.entries()) {
      try {
        const path = await uploadPublicImage(supabase, authData.user.id, `events/${eventId}`, file);
        const { error: mediaError } = await supabase.rpc("attach_event_media", { p_event_id: eventId, p_storage_path: path, p_alt_text: `${parsed.data.title} event image`, p_kind: index === 0 && cover ? "cover" : "gallery", p_sort_order: index });
        if (mediaError) throw new Error(mediaError.message);
      } catch (uploadError) {
        redirect(`/dashboard?message=${encodeURIComponent(`Your event draft is ready, but ${uploadError instanceof Error ? uploadError.message : "one image could not be added"}`)}`);
      }
    }
  }
  if (!eventId) redirect("/dashboard/events/new?error=We%20could%20create%20your%20event%20draft.");
  const { error: submissionError } = await supabase.rpc("submit_event_for_review", { p_event_id: eventId });
  if (submissionError) redirect(`/dashboard?message=${encodeURIComponent(`Your event draft is saved, but it could not be submitted: ${submissionError.message}`)}`);
  revalidatePath("/admin");
  revalidatePath("/steward");
  redirect("/dashboard?message=Your%20event%20is%20now%20with%20a%20local%20reviewer.");
}
