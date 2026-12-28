import React, { useEffect, useRef, useState } from "react";
import type { Pin } from "../types";
import { proxiedImageUrl } from "../lib/format";
import { loadUpload } from "../lib/pins";

interface PinImageProps {
  pin: Pin;
  /** Requested width for linked pictures. Uploads have a single size. */
  width?: number;
}

/** A pin's picture. Downloads only once it is about to scroll into view. */
export const PinImage: React.FC<PinImageProps> = ({ pin, width = 500 }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setIsNear(true);
        observer.disconnect();
      },
      { rootMargin: "300px" }
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isNear || pin.source !== "upload") return;
    let cancelled = false;
    loadUpload(pin.id).then(
      (url) => !cancelled && setUploadUrl(url),
      () => !cancelled && setState("error")
    );
    return () => {
      cancelled = true;
    };
  }, [isNear, pin.id, pin.source]);

  const linkUrl = isNear && pin.imageUrl ? proxiedImageUrl(pin.imageUrl, width) : null;
  const src =
    pin.source === "upload" ? uploadUrl : pin.source === "example" ? pin.imageUrl : linkUrl;

  return (
    <div ref={boxRef} className="image-container">
      {state === "error" ? (
        <span className="image-missing">Picture unavailable</span>
      ) : (
        src && (
          <img
            src={src}
            alt={pin.title}
            decoding="async"
            referrerPolicy="no-referrer"
            className={state === "loaded" ? "loaded" : ""}
            onLoad={() => setState("loaded")}
            onError={() => setState("error")}
          />
        )
      )}
    </div>
  );
};
