import React, { useState } from "react";
import type { PostInput } from "../types";
import { LIMITS, validatePost, type PostErrors } from "../lib/validatePost";
import { createPost, errorCode } from "../lib/posts";
import { Modal } from "./Modal";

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
      // Price: digits with at most one decimal point and two decimal places.
      if (field === "price" && !/^\d*\.?\d{0,2}$/.test(value)) return;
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
        <input
          {...fieldProps("price")}
          type="text"
          inputMode="decimal"
          placeholder="Price ($ Dollar Amount) e.g. 15.00"
          maxLength={10}
          autoComplete="off"
        />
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
