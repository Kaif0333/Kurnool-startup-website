"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

type MediaUploadFieldProps = {
  name: string;
  label: string;
  hint: string;
  multiple?: boolean;
  required?: boolean;
  className?: string;
};

export function MediaUploadField({ name, label, hint, multiple = false, required = false, className }: MediaUploadFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const previews = useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);

  useEffect(() => () => previews.forEach(({ url }) => URL.revokeObjectURL(url)), [previews]);

  function setSelectedFiles(nextFiles: File[]) {
    const transfer = new DataTransfer();
    nextFiles.forEach((file) => transfer.items.add(file));
    if (inputRef.current) inputRef.current.files = transfer.files;
    setFiles(nextFiles);
  }

  return <div className={`media-upload-field ${className ?? ""}`}>
    <div className="media-upload-copy"><span>{label}</span><small>{hint}</small></div>
    <input ref={inputRef} id={inputId} name={name} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} required={required} className="sr-only" onChange={(event) => setSelectedFiles(Array.from(event.target.files ?? []))} />
    <label htmlFor={inputId} className={`media-dropzone ${files.length ? "has-files" : ""}`}>
      <ImagePlus size={21} strokeWidth={1.6} /><b>{files.length ? `${files.length} image${files.length === 1 ? "" : "s"} selected` : "Choose images"}</b><small>JPEG, PNG, or WebP · 10 MB each</small>
    </label>
    {previews.length > 0 && <div className="media-preview-list" aria-live="polite">{previews.map(({ file, url }) => <div className="media-preview" key={`${file.name}-${file.lastModified}`} style={{ backgroundImage: `url(${url})` }}><span>{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={(event) => { event.preventDefault(); setSelectedFiles(files.filter((candidate) => candidate !== file)); }}><X size={15} /></button></div>)}</div>}
  </div>;
}
