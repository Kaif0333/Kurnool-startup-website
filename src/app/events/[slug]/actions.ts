"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const rsvpSchema = z.object({
  eventId: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{2,90}$/),
});

export async function reserveEventSeat(formData: FormData) {
  const parsed = rsvpSchema.safeParse({ eventId: formData.get("eventId"), slug: formData.get("slug") });
  const path = parsed.success ? `/events/${parsed.data.slug}` : "/events";
  if (!parsed.success) redirect(`${path}?error=This%20event%20link%20is%20not%20valid.`);
  if (!hasSupabaseEnv()) redirect(`${path}?error=Supabase%20is%20not%20configured%20yet.`);
  if (!(await enforceRateLimit("event_rsvp"))) redirect(`${path}?error=Please%20wait%20before%20trying%20again.`);

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect(`/sign-in?next=${encodeURIComponent(path)}`);

  const { data: status, error } = await supabase.rpc("register_for_event", { p_event_id: parsed.data.eventId });
  if (error) {
    if (error.message.toLowerCase().includes("complete your profile")) {
      redirect(`/onboarding?next=${encodeURIComponent(path)}&error=${encodeURIComponent(error.message)}`);
    }
    redirect(`${path}?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath(path);
  revalidatePath("/dashboard");
  const message = status === "waitlisted" ? "The room is full, so you have been added to the waitlist." : "Your seat is reserved. See you there.";
  redirect(`${path}?message=${encodeURIComponent(message)}`);
}
