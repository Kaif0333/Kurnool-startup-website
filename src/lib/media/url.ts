export function publicMediaUrl(path: string | null | undefined) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !baseUrl) return undefined;
  return `${baseUrl}/storage/v1/object/public/public-media/${path.split("/").map(encodeURIComponent).join("/")}`;
}
