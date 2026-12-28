import React, { useState } from "react";
import {
  AccountError,
  MIN_PASSWORD,
  cleanInviteCode,
  cleanUsername,
  finishJoining,
  signIn,
  signUp,
  usernameError,
} from "../lib/accounts";
import { Modal } from "./Modal";

interface AccountModalProps {
  onClose: () => void;
  /** Called once the person is signed in as a member. */
  onDone: () => void;
  /** Signed in, but sign-up was interrupted before the invite code was accepted. */
  needsInvite: boolean;
}

/** Mounted only while open, so it always starts on "Sign in" with empty fields. */
export const AccountModal: React.FC<AccountModalProps> = ({ onClose, onDone, needsInvite }) => {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  // While a request is running the session changes underneath; keep the form steady.
  const finishing = needsInvite && !isBusy;
  const showCode = finishing || mode === "signUp";

  const close = () => {
    if (!isBusy) onClose();
  };

  const submit = async (): Promise<boolean> => {
    if (finishing) {
      await finishJoining(cleanInviteCode(inviteCode));
      return true;
    }
    const name = cleanUsername(username);
    if (mode === "signIn") {
      if (!name || !password) throw new AccountError("Please enter your username and password.");
      return signIn(name, password);
    }
    const nameProblem = usernameError(name);
    if (nameProblem) throw new AccountError(nameProblem);
    if (password.length < MIN_PASSWORD) {
      throw new AccountError(`Passwords need at least ${MIN_PASSWORD} characters.`);
    }
    await signUp(name, password, cleanInviteCode(inviteCode));
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsBusy(true);
    try {
      if (await submit()) onDone();
    } catch (err) {
      setError(err instanceof AccountError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  };

  const title = finishing ? "Finish joining" : mode === "signIn" ? "Sign in" : "Create account";

  return (
    <Modal isOpen onClose={close} title={title}>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        {!finishing && (
          <>
            <label htmlFor="username-input">Username</label>
            <input
              id="username-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
            />
            <label htmlFor="password-input">Password</label>
            <input
              id="password-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signIn" ? "current-password" : "new-password"}
            />
          </>
        )}
        {showCode && (
          <>
            <label htmlFor="invite-input">Invite code</label>
            <input
              id="invite-input"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </>
        )}
        {!finishing && mode === "signUp" && (
          <p className="form-note">
            <strong>Save your password.</strong> Cork doesn't ask for an email, so a lost password
            can't be reset. Each pin privately records your time zone and device type for the site
            owner.
          </p>
        )}
        <button type="submit" className="primary-btn" disabled={isBusy}>
          {isBusy ? "One moment..." : title}
        </button>
      </form>
      {!finishing && (
        <button
          type="button"
          className="text-btn"
          disabled={isBusy}
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setError("");
          }}
        >
          {mode === "signIn" ? "Have an invite code? Create an account" : "Already joined? Sign in"}
        </button>
      )}
    </Modal>
  );
};
