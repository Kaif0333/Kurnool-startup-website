"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { enforceRateLimit } from "@/lib/security/rate-limit";

function safeNext(value: FormDataEntryValue | null) {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : "/dashboard";
}

export async function signIn(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/sign-in?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("sign_in"))) redirect("/sign-in?error=Too%20many%20attempts.%20Please%20wait%20a%20few%20minutes.");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  if (!email || !password) redirect("/sign-in?error=Enter%20your%20email%20and%20password.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`);
  redirect(next);
}

export async function signUp(formData: FormData) {
  if (!hasSupabaseEnv()) redirect("/sign-in?error=Supabase%20is%20not%20configured%20yet.");
  if (!(await enforceRateLimit("sign_up"))) redirect("/sign-in?error=Too%20many%20attempts.%20Please%20try%20again%20later.");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  if (!name || !email || password.length < 8) redirect("/sign-in?error=Use%20your%20name%2C%20email%2C%20and%20a%20password%20of%208%2B%20characters.");
  const supabase = await createClient();
  const callback = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
  callback.searchParams.set("next", next === "/dashboard" ? "/onboarding" : next);
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: callback.toString() } });
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`);
  redirect(`/sign-in?message=Check%20your%20inbox%20to%20confirm%20your%20email.&next=${encodeURIComponent(next)}`);
}
