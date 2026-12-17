import { useState } from "react";

type GameIconProps = {
  src: string | null;
  alt: string;
  className?: string;
};

export function GameIcon({ src, alt, className }: GameIconProps) {
  const [hidden, setHidden] = useState(false);
  if (!src || hidden) return null;
  return (
    <img
      className={className ?? "game-icon top-bar-icon"}
      src={src}
      alt=""
      title={alt}
      loading="lazy"
      decoding="async"
      onError={() => setHidden(true)}
    />
  );
}