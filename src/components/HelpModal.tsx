import React from "react";
import { Modal } from "./Modal";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="About Cork">
    <p className="form-note">
      Cork is a shared wall for cool things: game screenshots, art people made, and anything else
      worth a look.
    </p>
    <ul className="help-list">
      <li>
        <strong>Look around:</strong> No account needed. Click a card to flip it for the caption
        and credit, or open the picture full size, where you can also copy a link to share.
      </li>
      <li>
        <strong>Pin something:</strong> Use the button at the top (at the bottom on phones). You'll need
        an account, which takes a username, a password, and an invite code from the site owner.
      </li>
      <li>
        <strong>Pictures:</strong> Upload, drop, or paste one, or use a link. Uploads are shrunk in
        your browser, which also removes hidden details such as photo location. Animations become
        stills.
      </li>
      <li>
        <strong>Give credit:</strong> If someone else made it, say who.
      </li>
      <li>
        <strong>Remove or report:</strong> Both are on the back of a card. You can remove your own
        pins, and only the site owner sees reports.
      </li>
      <li>
        <strong>Limits:</strong> One pin every 30 seconds. If the board fills up it freezes, and
        you can still look around.
      </li>
      <li>
        <strong>What's recorded:</strong> Your username, and for each pin the time, your time zone,
        and your device type (like "Windows"). Only the site owner can see the time zone and device.
        Cork never asks for an email or phone number.
      </li>
      <li>
        <strong>Passwords can't be reset,</strong> so keep yours somewhere safe.
      </li>
    </ul>
    <button type="button" className="primary-btn" onClick={onClose}>
      Got it
    </button>
  </Modal>
);
