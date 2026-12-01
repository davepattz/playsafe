"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";

interface BlogArticleImageProps {
  fallback: StaticImageData;
  fallbackAlt: string;
  capsule?: { src: string; alt: string };
  fill?: boolean;
  sizes: string;
}

export default function BlogArticleImage({
  fallback,
  fallbackAlt,
  capsule,
  fill = false,
  sizes,
}: BlogArticleImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeCapsule = capsule && capsule.src !== failedSrc ? capsule : undefined;
  const image = activeCapsule
    ? { src: activeCapsule.src, width: 1232, height: 706 }
    : fallback;
  const background = activeCapsule?.src ?? fallback.blurDataURL;

  return (
    <>
      {fill && background && (
        <div
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center blur-2xl"
          style={{ backgroundImage: `url("${background}")` }}
        />
      )}
      <Image
        src={image}
        alt={fill ? "" : activeCapsule?.alt ?? fallbackAlt}
        fill={fill}
        preload={!fill}
        sizes={sizes}
        className={fill ? "object-contain" : "block h-auto w-full"}
        unoptimized
        onError={activeCapsule ? () => setFailedSrc(activeCapsule.src) : undefined}
      />
    </>
  );
}
