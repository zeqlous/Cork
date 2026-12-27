import React, { useEffect, useRef, useState } from "react";
import type { Category, PinInput } from "../types";
import { errorCode } from "../lib/errorCode";
import { previewableImageUrl, proxiedImageUrl } from "../lib/format";
import { createPin, type Author } from "../lib/pins";
import { PictureError, shrinkImage } from "../lib/shrinkImage";
import { CATEGORIES, LIMITS, validatePin, type PinErrors } from "../lib/validatePin";
import { Modal } from "./Modal";

interface PinModalProps {
  author: Author;
  onClose: () => void;
}

const EMPTY: PinInput = {
  title: "",
  caption: "",
  category: "games",
  game: "",
  madeByMe: true,
  credit: "",
  imageUrl: "",
};

const submitErrorMessage = (err: unknown): string => {
  switch (errorCode(err)) {
    case "permission-denied":
      return "Couldn't pin that. Wait 30 seconds between pins, and check that the board isn't frozen.";
    case "resource-exhausted":
      return "Cork is frozen for now. Please try again later.";
    case "unavailable":
      return "Couldn't reach the server. Check your connection and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
};

/** Mounted only while open, so every new pin starts from a blank form. */
export const PinModal: React.FC<PinModalProps> = ({ author, onClose }) => {
  const [form, setForm] = useState<PinInput>(EMPTY);
  const [source, setSource] = useState<"upload" | "link">("upload");
  const [upload, setUpload] = useState<{ blob: Blob; url: string } | null>(null);
  const [isShrinking, setIsShrinking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<PinErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [linkBroken, setLinkBroken] = useState(false);
  const latestPick = useRef(0);

  const set = <K extends keyof PinInput>(field: K, value: PinInput[K]) => {
    setForm((f) => ({ ...f, [field]: value }));
    const errorField = field === "imageUrl" ? "picture" : field;
    setErrors((errs) => ({ ...errs, [errorField]: undefined }));
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const pick = ++latestPick.current;
    setSource("upload");
    setIsShrinking(true);
    setErrors((errs) => ({ ...errs, picture: undefined }));
    try {
      const blob = await shrinkImage(file);
      if (pick === latestPick.current) setUpload({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      if (pick !== latestPick.current) return;
      setUpload(null);
      const picture = err instanceof PictureError ? err.message : "Couldn't read that picture.";
      setErrors((errs) => ({ ...errs, picture }));
    } finally {
      if (pick === latestPick.current) setIsShrinking(false);
    }
  };

  useEffect(() => {
    if (!upload) return;
    return () => URL.revokeObjectURL(upload.url);
  }, [upload]);

  // Paste a screenshot anywhere in the dialog. Pasted text still goes to the focused field.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      void pickFile(file);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  // Wait for typing to pause before loading a link preview.
  useEffect(() => {
    const id = setTimeout(() => {
      setPreviewUrl(previewableImageUrl(form.imageUrl));
      setLinkBroken(false);
    }, 400);
    return () => clearTimeout(id);
  }, [form.imageUrl]);

  const close = () => {
    if (!isSubmitting) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    const result = validatePin(form, source, upload !== null);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setIsSubmitting(true);
    try {
      await createPin(result.value, source === "upload" ? (upload?.blob ?? null) : null, author);
      onClose();
    } catch (err) {
      console.error("Error creating pin:", err);
      setSubmitError(submitErrorMessage(err));
      setIsSubmitting(false);
    }
  };

  const errorProps = (field: keyof PinErrors) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });
  const fieldError = (field: keyof PinErrors) =>
    errors[field] && (
      <span id={`${field}-error`} className="field-error">
        {errors[field]}
      </span>
    );
  const textProps = (field: "title" | "caption" | "game" | "credit") => ({
    id: `${field}-input`,
    value: form[field],
    maxLength: LIMITS[field],
    autoComplete: "off",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(field, e.target.value),
    ...errorProps(field),
  });

  return (
    <Modal isOpen onClose={close} title="Pin something">
      {submitError && (
        <div className="form-error" role="alert">
          {submitError}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        {source === "upload" ? (
          <label
            className={`drop-zone ${isDragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void pickFile(e.dataTransfer.files[0]);
            }}
          >
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Choose a picture"
              onChange={(e) => {
                void pickFile(e.target.files?.[0]);
                e.target.value = ""; // so picking the same file again still counts
              }}
              {...errorProps("picture")}
            />
            {upload && !isShrinking && <img src={upload.url} alt="Your picture" />}
            <span aria-live="polite">
              {isShrinking
                ? "Preparing picture..."
                : upload
                  ? "Choose a different picture"
                  : "Choose, drop, or paste a picture"}
            </span>
          </label>
        ) : (
          <>
            <label htmlFor="link-input">Link to a picture</label>
            <input
              id="link-input"
              type="url"
              inputMode="url"
              placeholder="https://..."
              value={form.imageUrl}
              maxLength={LIMITS.imageUrl}
              autoComplete="off"
              onChange={(e) => set("imageUrl", e.target.value)}
              {...errorProps("picture")}
            />
            {previewUrl && !linkBroken && (
              <img
                className="link-preview"
                src={proxiedImageUrl(previewUrl)}
                alt="Preview of the linked picture"
                referrerPolicy="no-referrer"
                onError={() => setLinkBroken(true)}
              />
            )}
            {previewUrl && linkBroken && (
              <p className="form-note" role="status">
                Couldn't load that. Check that the link goes straight to a picture.
              </p>
            )}
          </>
        )}
        {fieldError("picture")}
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setSource(source === "upload" ? "link" : "upload");
            setErrors((errs) => ({ ...errs, picture: undefined }));
          }}
        >
          {source === "upload" ? "Use a link instead" : "Upload a picture instead"}
        </button>

        <label htmlFor="title-input">Title</label>
        <input type="text" {...textProps("title")} />
        {fieldError("title")}

        <label htmlFor="category-input">Category</label>
        <select
          id="category-input"
          value={form.category}
          onChange={(e) => set("category", e.target.value as Category)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        {form.category === "games" && (
          <>
            <label htmlFor="game-input">Which game? (optional)</label>
            <input type="text" {...textProps("game")} />
            {fieldError("game")}
          </>
        )}

        <label className="check-row">
          <input
            type="checkbox"
            checked={form.madeByMe}
            onChange={(e) => set("madeByMe", e.target.checked)}
          />
          I made or captured this
        </label>
        {!form.madeByMe && (
          <>
            <label htmlFor="credit-input">Who made it, or where is it from?</label>
            <input type="text" {...textProps("credit")} />
            {fieldError("credit")}
          </>
        )}

        <label htmlFor="caption-input">Caption (optional)</label>
        <textarea rows={3} {...textProps("caption")} />
        {fieldError("caption")}
        <span className="char-counter">
          {form.caption.length}/{LIMITS.caption}
        </span>

        <button type="submit" className="primary-btn" disabled={isSubmitting || isShrinking}>
          {isSubmitting ? "Pinning..." : "Pin it"}
        </button>
      </form>
    </Modal>
  );
};
