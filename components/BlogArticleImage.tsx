"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";

interface BlogArticleImageProps {
  fallback: StaticImageData;
  fallbackAlt: string;
  capsule?: { src: string; alt: string };
  fill?: boolean;
  preload?: boolean;
  sizes: string;
}

export default function BlogArticleImage({
  fallback,
  fallbackAlt,
  capsule,
  fill = false,
  preload = !fill,
  sizes,
}: BlogArticleImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeCapsule = capsule && capsule.src !== failedSrc ? capsule : undefined;
  const image = activeCapsule
    ? { src: activeCapsule.src, width: 1232, height: 706 }
    : fallback;

  return (
    <Image
      src={image}
      alt={fill ? "" : activeCapsule?.alt ?? fallbackAlt}
      fill={fill}
      preload={preload}
      sizes={sizes}
      className={fill ? "object-cover" : "block h-auto w-full"}
      unoptimized
      onError={activeCapsule ? () => setFailedSrc(activeCapsule.src) : undefined}
    />
  );
}
