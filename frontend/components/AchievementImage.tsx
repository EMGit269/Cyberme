"use client";

import { useEffect, useState } from "react";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

const FALLBACK_SRC = "/achievements/placeholder.svg";

export function AchievementImage({ src, alt, width, height }: Props) {
  const [imageSrc, setImageSrc] = useState(src);

  useEffect(() => {
    setImageSrc(src);
  }, [src]);

  return (
    <img
      src={imageSrc}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (imageSrc !== FALLBACK_SRC) {
          setImageSrc(FALLBACK_SRC);
        }
      }}
      style={{ width, height, objectFit: "contain", imageRendering: "pixelated" }}
    />
  );
}
