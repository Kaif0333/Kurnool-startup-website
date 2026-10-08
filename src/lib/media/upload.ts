import { randomUUID } from "node:crypto";

const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const maxImageBytes = 10 * 1024 * 1024;
const maxBatchBytes = 24 * 1024 * 1024;
const maxImagesPerSubmission = 5;

type UploadClient = {
  storage: {
    from: (bucket: string) => {
      upload: (path: string, file: File, options: { contentType: string; upsert: boolean }) => Promise<{ data: { path: string } | null; error: { message: string } | null }>;
      remove: (paths: string[]) => Promise<unknown>;
    };
  };
};

export function getImages(formData: FormData, field: string) {
  return formData.getAll(field).filter((value): value is File => value instanceof File && value.size > 0);
}

export function assertImageBatch(files: File[]) {
  if (files.length > maxImagesPerSubmission) throw new Error(`Choose at most ${maxImagesPerSubmission} images.`);
  if (files.some((file) => !allowedImageTypes.has(file.type))) throw new Error("Use JPEG, PNG, or WebP images only.");
  if (files.some((file) => file.size > maxImageBytes)) throw new Error("Each image must be 10 MB or smaller.");
  if (files.reduce((total, file) => total + file.size, 0) > maxBatchBytes) throw new Error("Keep all selected images under 24 MB in total.");
}

export async function uploadPublicImage(client: UploadClient, userId: string, folder: string, file: File) {
  const extension = allowedImageTypes.get(file.type);
  if (!extension) throw new Error("Use a JPEG, PNG, or WebP image.");
  if (file.size > maxImageBytes) throw new Error("Each image must be 10 MB or smaller.");

  const path = `${userId}/${folder}/${randomUUID()}.${extension}`;
  const { data, error } = await client.storage.from("public-media").upload(path, file, { contentType: file.type, upsert: false });
  if (error || !data) throw new Error(error?.message ?? "Image upload failed.");
  return data.path;
}

export async function removePublicImages(client: UploadClient, paths: string[]) {
  if (paths.length) await client.storage.from("public-media").remove(paths);
}
