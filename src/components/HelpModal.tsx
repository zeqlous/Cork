import React from "react";
import { Modal } from "./Modal";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Board Guide & Tips">
    <ul className="help-list">
      <li>
        <strong>Flip Polaroids:</strong> Click or tap any card to flip it over and read its
        description and posting date.
      </li>
      <li>
        <strong>Create a Listing:</strong> Use the <strong>"+"</strong> button in the
        bottom-right corner to pin your own item to the public board.
      </li>
      <li>
        <strong>Remove a Listing:</strong> Posts you made on this browser show a
        <strong> Remove</strong> button on their back side.
      </li>
      <li>
        <strong>Search & Filters:</strong> Type in the search bar to match titles, descriptions,
        and sellers. Open <strong>Filters</strong> to narrow by price range, listings with a photo,
        or only your own listings.
      </li>
      <li>
        <strong>Image Links:</strong> Paste a direct https:// image URL (Unsplash, Imgur, etc.).
        If a link breaks, a placeholder is shown instead.
      </li>
      <li>
        <strong>Themes:</strong> Use the dropdown in the top bar to switch themes. Your choice
        is remembered.
      </li>
      <li>
        <strong>Fair use:</strong> To keep things tidy, each visitor can post once every 30
        seconds.
      </li>
    </ul>

    <button type="button" className="primary-btn" onClick={onClose}>
      Got It!
    </button>
  </Modal>
);
