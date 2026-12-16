import React, { useState } from "react";
import type { Post } from "../types";
import { formatDate, formatPrice, withScheme } from "../lib/format";

interface CardProps {
  item: Post;
  isOwner: boolean;
  onDelete: (id: string) => Promise<void>;
}

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='225' viewBox='0 0 300 225'><rect width='100%' height='100%' fill='%232b2b2b'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%23ffffff' font-family='monospace' font-size='16'>NO IMAGE</text></svg>";

/**
 * Routes images through the free weserv.nl proxy, which resizes to 500px and
 * converts to WebP. Users paste arbitrarily large originals; this makes them far
 * smaller and avoids mixed-content issues with http:// links.
 */
const proxied = (url: string) =>
  `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=500&output=webp&q=80`;

const isTouch = typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches;
const verb = isTouch ? "Tap" : "Click";

const CardImage: React.FC<{ url: string | null; title: string }> = ({ url, title }) => {
  const raw = withScheme(url);
  // Try the proxy first, then the original URL, then the placeholder.
  const [attempt, setAttempt] = useState<0 | 1 | 2>(raw ? 0 : 2);
  const [isLoaded, setIsLoaded] = useState(false);
  const src = attempt === 0 && raw ? proxied(raw) : attempt === 1 && raw ? raw : FALLBACK_IMAGE;

  return (
    <div className="image-container">
      <img
        src={src}
        alt={raw ? `Photo of ${title}` : ""}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={isLoaded ? "loaded" : ""}
        onLoad={() => setIsLoaded(true)}
        onError={() => setAttempt((a) => (a < 2 ? ((a + 1) as 1 | 2) : 2))}
      />
    </div>
  );
};

export const Card: React.FC<CardProps> = React.memo(({ item, isOwner, onDelete }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const toggle = () => setIsFlipped((prev) => !prev);

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Remove "${item.title}" from the board?`)) return;
    setIsDeleting(true);
    try {
      await onDelete(item.id);
    } catch {
      setIsDeleting(false);
    }
  };

  return (
    <article
      className={`card-container ${isFlipped ? "flipped" : ""}`}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      }}
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={`${item.title}, ${formatPrice(item.price)}. ${isFlipped ? "Showing details" : "Press to show details"}.`}
    >
      <div className="card-inner">
        <div className="card-face card-front" aria-hidden={isFlipped}>
          <CardImage key={item.imageUrl ?? ""} url={item.imageUrl} title={item.title} />
          <h3>{item.title}</h3>
          <p className="price">{formatPrice(item.price)}</p>
          <div className="seller">Seller: {item.seller}</div>
          <span className="flip-hint">{verb} to flip ↺</span>
        </div>

        <div className="card-face card-back" aria-hidden={!isFlipped}>
          <h3>{item.title}</h3>
          <div className="description">
            <p>{item.description || "No description provided."}</p>
          </div>
          <div className="meta-info">
            <div>Seller: {item.seller}</div>
            <span className="date">Posted: {formatDate(item.createdAt)}</span>
            {isOwner && (
              <button
                type="button"
                className="delete-btn"
                onClick={handleDelete}
                onKeyDown={(e) => e.stopPropagation()}
                disabled={isDeleting}
                tabIndex={isFlipped ? 0 : -1}
              >
                {isDeleting ? "Removing..." : "Remove listing"}
              </button>
            )}
            <span className="flip-hint back-hint">{verb} to return ↺</span>
          </div>
        </div>
      </div>
    </article>
  );
});

Card.displayName = "Card";
