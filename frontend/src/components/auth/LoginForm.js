// src/components/auth/LoginForm.js
import React, { useEffect, useState } from "react";
import { Info, TriangleAlert } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { pageAfterSignIn } from "../../services/afterSignIn";
import { useUser } from "./UserContext";
import { peekSignOutReason, clearSignOutReason, describeSignOut } from "../../services/signOutReason";

export default function LoginForm() {
  const { login, isLoading, error, clearError } = useUser();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [requiresVerification, setRequiresVerification] = useState(false);
  // If the app had to sign this student out (not their own Log out), say why, once.
  const [signedOutNote] = useState(() => {
    const r = peekSignOutReason();
    return r ? describeSignOut(r.code) : null;
  });
  useEffect(() => { clearSignOutReason(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setRequiresVerification(false);

    const result = await login(email, password);

    if (result.success) {
      navigate(pageAfterSignIn());
    } else if (result.requiresVerification) {
      sessionStorage.setItem("pendingVerificationEmail", email);
      setRequiresVerification(true);
      setTimeout(() => {
        navigate("/verify");
      }, 1500);
    }
  };

  const inputCls =
    "w-full md:w-[85%] py-3.5 md:py-4 px-5 rounded-token-md bg-surface text-ink placeholder:text-muted/70 shadow-[inset_0_4px_8px_rgb(var(--sage)/0.55),inset_0_-2px_4px_rgb(var(--highlight)/0.9)] outline-none text-base md:text-sm font-medium focus:ring-2 focus:ring-focus-ring transition-all";

  return (
    <div className="w-full flex flex-col items-center">
      <form onSubmit={handleSubmit} className="w-full flex flex-col items-center animate-in fade-in slide-in-from-left-4">
        <h2 className="text-2xl font-black text-ink mb-1">Welcome Back</h2>
        <p className="text-muted text-xs font-bold mb-6 uppercase tracking-widest">Reconnect with goals</p>

        {signedOutNote && !error && (
          <div role="status" className="w-full md:w-[85%] mb-4 p-3 bg-surface-2 shadow-neu-inset text-ink rounded-token-sm text-xs font-bold text-center leading-relaxed">
            <Info size={14} className="inline -mt-0.5 mr-1.5 text-brand" />{signedOutNote}
          </div>
        )}

        {error && (
          <div className="w-full md:w-[85%] mb-4 p-3 bg-focus/10 border border-focus/30 text-focus rounded-token-sm text-sm font-bold text-center">
            {error}
          </div>
        )}

        {requiresVerification && (
          <div className="w-full md:w-[85%] mb-4 p-3 bg-warn/15 border border-warn/40 text-ink rounded-token-sm text-sm font-bold text-center">
            <TriangleAlert size={15} className="inline -mt-0.5 mr-1.5 text-warn" />Email not verified! Redirecting to verification page...
          </div>
        )}

        <div className="w-full space-y-3 flex flex-col items-center">
          <input
            type="email"
            placeholder="Growth Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            required
          />
          <input
            type="password"
            placeholder="Access Key"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            required
          />
        </div>

        <div className="w-full md:w-[85%] text-right mt-0 md:mt-2">
          <Link to="/forgot-password" className="inline-flex md:inline items-center min-h-[44px] md:min-h-0 text-[12px] md:text-[10px] font-bold text-sage-deep hover:text-ink transition-colors">
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full md:w-[85%] py-4 mt-2 md:mt-6 rounded-token-md bg-grad-hero text-on-brand font-black text-[11px] tracking-widest uppercase shadow-[0_10px_24px_rgb(var(--brand)/0.4)] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300 disabled:opacity-60"
        >
          {isLoading ? "LOGGING IN..." : "UNLEASH FOCUS"}
        </button>

        <div className="relative w-full md:w-[85%] my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-sage"></div>
          </div>
          <div className="relative flex justify-center">
            <span className="bg-surface px-3 text-xs font-bold text-muted uppercase tracking-wider">or</span>
          </div>
        </div>
      </form>
    </div>
  );
}
