"use client";

import { useState } from "react";

export function initials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const SIZES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-14 w-14 text-lg",
  "2xl": "h-28 w-28 text-3xl",
} as const;

interface Props {
  name: string;
  photoUrl?: string;
  size?: keyof typeof SIZES;
}

/** Foto da figura política; se não houver URL ou a imagem falhar, mostra as iniciais. */
export function Avatar({ name, photoUrl, size = "md" }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const dims = SIZES[size];

  if (photoUrl && failedUrl !== photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URLs externas arbitrárias, cadastradas pelo admin
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(photoUrl)}
        className={`${dims} shrink-0 rounded-full bg-stone-100 object-cover`}
      />
    );
  }

  return (
    <span
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
