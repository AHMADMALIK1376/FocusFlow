import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Button, Field, Input } from "../../components/ui";
import { useUser } from "../../components/auth/UserContext";
import { authAPI } from "../../services/api";

// Settings > Delete account (also the link on the privacy page: /settings?open=delete).
// Password accounts type their password; an account made with Google has none, so the server
// asks for the email address instead.
export default function DeleteAccount() {
  const { logout } = useUser();
  const navigate = useNavigate();
  const [byEmail, setByEmail] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authAPI.deleteAccount(byEmail ? { confirmEmail: value } : { password: value });
      logout();
      navigate("/login");
    } catch (err) {
      if (err.code === "CONFIRM_EMAIL" && !byEmail) {
        setByEmail(true);
        setValue("");
      }
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-ink">
        Your subjects, grades, attendance and everything else you saved are deleted, here and in the phone app. <b>This cannot be undone.</b>
      </p>
      <Field label={byEmail ? "Type your email address to confirm" : "Type your password to confirm"} htmlFor="delete-confirm">
        <Input id="delete-confirm" type={byEmail ? "email" : "password"} autoComplete={byEmail ? "off" : "current-password"} value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      {!byEmail && !error && <p className="text-xs text-muted">Signed in with Google? Press the button and we will ask for your email instead.</p>}
      {error && <p role="alert" className="text-sm font-bold text-focus-ink">{error}</p>}
      <Button type="submit" variant="danger" size="md" className="self-start gap-1.5" disabled={busy}>
        <Trash2 size={16} /> {busy ? "Deleting…" : "Delete my account"}
      </Button>
    </form>
  );
}
