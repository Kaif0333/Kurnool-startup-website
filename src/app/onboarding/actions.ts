"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getImages, removePublicImages, uploadPublicImage } from "@/lib/media/upload";

const onboardingSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{2,30}$/),
  location: z.string().trim().min(1).max(80),
  role: z.enum(["Founder", "Investor", "Builder", "Community Partner"]),
});

function safeNext(value: FormDataEntryValue | null) {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : "/dashboard";
}

export async function completeOnboarding(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const onboardingPath = `/onboarding?next=${encodeURIComponent(next)}`;
  if (!hasSupabaseEnv()) redirect(`${onboardingPath}&error=Supabase%20is%20not%20configured%20yet.`);

  const parsed = onboardingSchema.safeParse({
    displayName: formData.get("displayName"),
    handle: formData.get("handle"),
    location: formData.get("location"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    redirect(`${onboardingPath}&error=Add%20your%20name%2C%20a%20valid%20handle%2C%20and%20your%20location.`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_onboarding", {
    p_display_name: parsed.data.displayName,
    p_handle: parsed.data.handle,
    p_home_geo_slug: parsed.data.location,
    p_roles: [parsed.data.role],
  });
  if (error) redirect(`${onboardingPath}&error=${encodeURIComponent(error.message)}`);
  const { data: authData } = await supabase.auth.getUser();
  const avatar = getImages(formData, "avatarImage")[0];
  if (authData.user && avatar) {
    let path: string | undefined;
    try {
      path = await uploadPublicImage(supabase, authData.user.id, "profiles/avatar", avatar);
      const { error: avatarError } = await supabase.rpc("set_profile_avatar", { p_storage_path: path });
      if (avatarError) throw new Error(avatarError.message);
    } catch (uploadError) {
      if (path) await removePublicImages(supabase, [path]);
      redirect(`${onboardingPath}&error=${encodeURIComponent(uploadError instanceof Error ? uploadError.message : "Your profile was saved, but the avatar could not be uploaded.")}`);
    }
  }
  revalidatePath("/discover");
  revalidatePath("/people/[handle]", "page");
  redirect(`${next}${next.includes("?") ? "&" : "?"}message=Your%20community%20profile%20is%20ready.`);
}
