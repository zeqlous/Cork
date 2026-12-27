import React, { useRef, useState } from "react";
import type { Pin } from "../types";
import { formatDate } from "../lib/format";
import { CATEGORIES } from "../lib/validatePin";
import { PinImage } from "./PinImage";

interface CardProps {
  pin: Pin;
  isLiked: boolean;
  /** Owner of the pin, or the site owner. */
  canRemove: boolean;
  canReport: boolean;
  /** Only ever above zero for the site owner. */
  reportCount: number;
  onLike: (pin: Pin, liked: boolean) => Promise<void>;
  onView: (pin: Pin) => void;
  onReport: (pin: Pin) => void;
  onRemove: (pin: Pin) => Promise<void>;
}

const categoryLabel = (pin: Pin) =>
  pin.game || CATEGORIES.find((c) => c.value === pin.category)?.label;

export const Card: React.FC<CardProps> = React.memo(
  ({ pin, isLiked, canRemove, canReport, reportCount, onLike, onView, onReport, onRemove }) => {
    const [isFlipped, setIsFlipped] = useState(false);
    const [isBusy, setIsBusy] = useState(false);
    const frontFlip = useRef<HTMLButtonElement>(null);
    const backFlip = useRef<HTMLButtonElement>(null);

    // The hidden face is inert, so keyboard focus has to move to the visible one.
    const flipWithButton = () => {
      const target = isFlipped ? frontFlip : backFlip;
      setIsFlipped(!isFlipped);
      requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
    };

    const run = async (action: () => Promise<void>) => {
      setIsBusy(true);
      try {
        await action();
      } finally {
        setIsBusy(false);
      }
    };

    return (
      <article
        className={`card-container ${isFlipped ? "flipped" : ""}`}
        aria-label={pin.title}
        onClick={(e) => {
          // Clicking anywhere flips, except on the card's own buttons.
          if (!(e.target as HTMLElement).closest("button")) setIsFlipped((f) => !f);
        }}
      >
        <div className="card-inner">
          <div className="card-face card-front" inert={isFlipped}>
            <PinImage pin={pin} />
            <h3>{pin.title}</h3>
            <p className="tag">{categoryLabel(pin)}</p>
            {reportCount > 0 && <p className="report-flag">Reported: {reportCount}</p>}
            <div className="card-footer">
              <span className="pinned-by">{pin.username}</span>
              <button
                type="button"
                className="like-btn"
                aria-pressed={isLiked}
                aria-label={`Like ${pin.title}, ${pin.likes} so far`}
                disabled={isBusy}
                onClick={() => run(() => onLike(pin, !isLiked))}
              >
                {isLiked ? "♥" : "♡"} {pin.likes}
              </button>
              <button ref={frontFlip} type="button" className="flip-btn" onClick={flipWithButton}>
                Flip<span className="sr-only"> {pin.title}</span> ↺
              </button>
            </div>
          </div>

          <div className="card-face card-back" inert={!isFlipped}>
            <h3>{pin.title}</h3>
            <div className="description">
              <p>{pin.caption || "No caption."}</p>
            </div>
            <div className="meta-info">
              <div>Pinned by {pin.username}</div>
              <div>{pin.madeByMe ? "Their own work" : `Credit: ${pin.credit}`}</div>
              <div>{formatDate(pin.createdAt)}</div>
            </div>
            <div className="card-actions">
              <button type="button" onClick={() => onView(pin)}>
                Full size
              </button>
              {canReport && (
                <button type="button" onClick={() => onReport(pin)}>
                  Report
                </button>
              )}
              {canRemove && (
                <button
                  type="button"
                  className="danger"
                  disabled={isBusy}
                  onClick={() => run(() => onRemove(pin))}
                >
                  Remove
                </button>
              )}
              <button ref={backFlip} type="button" className="flip-btn" onClick={flipWithButton}>
                Flip back ↺
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }
);

Card.displayName = "Card";
