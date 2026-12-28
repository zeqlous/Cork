import React, { useState } from "react";
import { Modal } from "./Modal";

interface AskModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** Shows a text box with this label. Its text is passed to onConfirm. */
  reasonLabel?: string;
  /** Resolves to a message to show if it failed, or null once done. */
  onConfirm: (reason: string) => Promise<string | null>;
  onClose: () => void;
}

const MAX_REASON = 200; // matches firestore.rules

/** Asks before doing something. Mounted only while open. */
export const AskModal: React.FC<AskModalProps> = ({
  title,
  message,
  confirmLabel,
  reasonLabel,
  onConfirm,
  onClose,
}) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const close = () => {
    if (!isBusy) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError(null);
    const problem = await onConfirm(reason);
    setIsBusy(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <Modal isOpen onClose={close} title={title}>
      <p className="ask-message">{message}</p>
      <form onSubmit={handleSubmit}>
        {reasonLabel && (
          <>
            <label htmlFor="reason-input">{reasonLabel}</label>
            <textarea
              id="reason-input"
              rows={3}
              maxLength={MAX_REASON}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="secondary-btn" onClick={close} disabled={isBusy}>
            Cancel
          </button>
          <button type="submit" className="primary-btn danger-btn" disabled={isBusy}>
            {isBusy ? "One moment..." : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
};
