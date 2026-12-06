import { ImageBrokenIcon } from "@phosphor-icons/react";
import { useState } from "react";

export function ProductThumb({ url, size = "sm" }: { url: string | null; size?: "sm" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const box = size === "sm" ? "size-11" : "size-20";
  if (!url || failed) {
    return (
      <span className={`${box} grid shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-3`}>
        <ImageBrokenIcon size={size === "sm" ? 18 : 26} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${box} shrink-0 rounded-xl bg-white object-contain p-1`}
    />
  );
}
