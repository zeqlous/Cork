import React, { useEffect, useState } from "react";
import type { PostInput } from "../types";
import { LIMITS, validatePost, type PostErrors } from "../lib/validatePost";
import { createPost, errorCode } from "../lib/posts";
import { formatPrice, previewableImageUrl, proxiedImageUrl } from "../lib/format";
import { PRICE_INPUT_PATTERN } from "../lib/filterAndSort";
import { Modal } from "./Modal";

const useDebouncedValue = <T,>(value: T, delayMs: number): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
};

/** Thumbnail shown under the image field so users can confirm the link works before posting. */
const ImagePreview: React.FC<{ url: string }> = ({ url }) => {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  return (
    <div className="image-preview" aria-live="polite">
      {status !== "error" && (
        <img
          src={proxiedImageUrl(url)}
          alt="Preview of the linked image"
          referrerPolicy="no-referrer"
          className={status === "loaded" ? "loaded" : ""}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
        />
      )}
      <span className="image-preview-status">
        {status === "loading" && "Loading preview..."}
        {status === "error" && "Couldn't load that image. Check that it's a direct image link."}
      </span>
    </div>
  );
};

interface PostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const EMPTY: PostInput = { title: "", price: "", description: "", seller: "", imageUrl: "" };

const submitErrorMessage = (err: unknown): string => {
  switch (errorCode(err)) {
    case "permission-denied":
      return "You're posting a little fast. Please wait 30 seconds between posts.";
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "Posting is temporarily unavailable (sign-in is disabled on the server).";
    case "unavailable":
    case "auth/network-request-failed":
      return "Couldn't reach the server. Check your connection and try again.";
    default:
      return "Failed to create post. Please try again.";
  }
};

export const PostModal: React.FC<PostModalProps> = ({ isOpen, onClose }) => {
  const [form, setForm] = useState<PostInput>(EMPTY);
  const [errors, setErrors] = useState<PostErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update =
    (field: keyof PostInput) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = e.target;
      // Price: up to 9 whole digits ($999,999,999) and at most two decimal places.
      if (field === "price" && !PRICE_INPUT_PATTERN.test(value)) return;
      setForm((f) => ({ ...f, [field]: value }));
      if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
    };

  const close = () => {
    if (isSubmitting) return;
    setErrors({});
    setSubmitError("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    const result = validatePost(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await createPost(result.value);
      setForm(EMPTY);
      setErrors({});
      onClose();
    } catch (err) {
      console.error("Error creating post:", err);
      setSubmitError(submitErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const priceNumber = Number(form.price);
  const pricePreview =
    form.price && Number.isFinite(priceNumber) && priceNumber > 0 ? formatPrice(priceNumber) : "";

  // Wait for typing to pause before loading the preview, so we don't fetch every keystroke.
  const previewUrl = useDebouncedValue(previewableImageUrl(form.imageUrl), 400);

  const fieldProps = (field: keyof PostInput) => ({
    id: `${field}-input`,
    name: field,
    value: form[field],
    onChange: update(field),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  const fieldError = (field: keyof PostInput) =>
    errors[field] ? (
      <span id={`${field}-error`} className="field-error">
        {errors[field]}
      </span>
    ) : null;

  return (
    <Modal isOpen={isOpen} onClose={close} title="Create New Listing">
      {submitError && (
        <div className="form-error" role="alert">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="title-input" className="sr-only">Title</label>
        <input
          {...fieldProps("title")}
          type="text"
          placeholder={`Item Title (Max ${LIMITS.title} chars)`}
          maxLength={LIMITS.title}
          autoComplete="off"
        />
        {fieldError("title")}
        <span className="char-counter">{form.title.length}/{LIMITS.title}</span>

        <label htmlFor="price-input" className="sr-only">Price in US dollars</label>
        <div className="price-field">
          <input
            {...fieldProps("price")}
            type="text"
            inputMode="decimal"
            placeholder="Price ($ Dollar Amount) e.g. 15.00"
            maxLength={12}
            autoComplete="off"
          />
          {pricePreview && (
            <output htmlFor="price-input" className="price-preview" aria-label="Price as it will appear">
              {pricePreview}
            </output>
          )}
        </div>
        {fieldError("price")}

        <label htmlFor="seller-input" className="sr-only">Seller Name</label>
        <input
          {...fieldProps("seller")}
          type="text"
          placeholder={`Seller Name (Max ${LIMITS.seller} chars)`}
          maxLength={LIMITS.seller}
          autoComplete="nickname"
        />
        {fieldError("seller")}
        <span className="char-counter">{form.seller.length}/{LIMITS.seller}</span>

        <label htmlFor="imageUrl-input" className="sr-only">Image URL (optional)</label>
        <input
          {...fieldProps("imageUrl")}
          type="url"
          inputMode="url"
          placeholder="Image URL (Optional, https://...)"
          maxLength={LIMITS.imageUrl}
          autoComplete="off"
        />
        {fieldError("imageUrl")}
        {previewUrl && <ImagePreview key={previewUrl} url={previewUrl} />}

        <label htmlFor="description-input" className="sr-only">Description</label>
        <textarea
          {...fieldProps("description")}
          placeholder={`Description (Max ${LIMITS.description} chars)`}
          rows={4}
          maxLength={LIMITS.description}
        />
        {fieldError("description")}
        <span className="char-counter">{form.description.length}/{LIMITS.description}</span>

        <button type="submit" className="primary-btn" disabled={isSubmitting}>
          {isSubmitting ? "Posting..." : "Post Item"}
        </button>
      </form>
    </Modal>
  );
};
