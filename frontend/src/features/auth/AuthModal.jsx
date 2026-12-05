import { useEffect, useState } from "react";
import { api } from "../../services/api";
import RegistrationVerification from "../email-verification/RegistrationVerification";
import OtpCodeInput from "../email-verification/OtpCodeInput";
import { OTP_RESEND_COOLDOWN_SECONDS } from "../email-verification/constants";

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

export default function AuthModal({ mode, setMode, close, onAuth }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    role: "Domestic",
  });
  const [step, setStep] = useState("credentials");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (!resendSeconds) return undefined;
    const timer = window.setInterval(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  function update(event) {
    const { name, value } = event.target;
    setForm({
      ...form,
      [name]: name === "phoneNumber" ? value.replace(/\D/g, "").slice(0, 10) : value,
    });
  }

  function updateCode(value) {
    setForm((currentForm) => ({ ...currentForm, code: value }));
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setStep("credentials");
    setError("");
    setNotice("");
    setResendSeconds(0);
    setShowPasswords(false);
    setForm({ ...form, password: "" });
  }

  async function resendCode() {
    setLoading(true);
    setError("");
    let cooldownSeconds = OTP_RESEND_COOLDOWN_SECONDS;
    try {
      if (step === "verify-registration") {
        await api("/api/auth/register/resend", {
          method: "POST",
          body: JSON.stringify({ email: form.email }),
        });
        setNotice("If a registration is awaiting verification, a new code has been sent.");
      } else if (step === "verify-login") {
        const result = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.email, password: form.password }),
        });
        cooldownSeconds = result.retry_after || OTP_RESEND_COOLDOWN_SECONDS;
        setNotice("A new sign-in code has been sent to your email.");
      } else {
        await api("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: form.email }),
        });
        setNotice("If an active account exists, the request was accepted. Check your email shortly.");
      }
      setResendSeconds(cooldownSeconds);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (step === "new-password" && form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (step === "verify-registration") {
        const user = await api("/api/auth/register/verify", {
          method: "POST",
          body: JSON.stringify({ email: form.email, code: form.code }),
        });
        onAuth(user);
      } else if (step === "verify-login") {
        const user = await api("/api/auth/login/verify", {
          method: "POST",
          body: JSON.stringify({ email: form.email, code: form.code }),
        });
        onAuth(user);
      } else if (step === "verify-reset-code") {
        const result = await api("/api/auth/verify-reset-code", {
          method: "POST",
          body: JSON.stringify({ email: form.email, code: form.code }),
        });
        setForm({ ...form, resetToken: result.reset_token, code: "", password: "", confirmPassword: "" });
        setStep("new-password");
        setShowPasswords(false);
      } else if (step === "new-password") {
        await api("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: form.resetToken,
            password: form.password,
            confirm_password: form.confirmPassword,
          }),
        });
        changeMode("login");
        setNotice("Password reset successfully. Sign in with your new password.");
      } else if (mode === "forgot") {
        await api("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: form.email }),
        });
        setForm({ ...form, password: "", code: "" });
        setStep("verify-reset-code");
        setResendSeconds(OTP_RESEND_COOLDOWN_SECONDS);
        setNotice("If an active account exists, the request was accepted. Check your email shortly.");
      } else if (mode === "login") {
        const result = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.email, password: form.password }),
        });
        setStep("verify-login");
        setResendSeconds(result.retry_after || OTP_RESEND_COOLDOWN_SECONDS);
        setNotice("A verification code has been sent to your email.");
      } else {
        const result = await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            phone_number: form.phoneNumber,
            password: form.password,
            role: form.role,
          }),
        });
        setStep("verify-registration");
        setResendSeconds(result.retry_after || OTP_RESEND_COOLDOWN_SECONDS);
        setNotice(`A verification code has been sent to ${result.email || form.email}.`);
      }
    } catch (submissionError) {
      setError(submissionError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={close}>
      <section
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" type="button" aria-label="Close" onClick={close}>×</button>
        <p className="eyebrow">Welcome to VoltWise</p>
        <h2 id="auth-title">
          {step === "verify-registration" || step === "verify-login" || step === "verify-reset-code" ? "Verify your email"
            : step === "new-password" ? "Reset password"
              : mode === "register" ? "Create account"
                : mode === "forgot" ? "Forgot password" : "Sign in"}
        </h2>
        <form onSubmit={submit}>
          {step === "verify-registration" ? (
            <RegistrationVerification
              email={form.email}
              code={form.code || ""}
              onCodeChange={updateCode}
            />
          ) : step === "verify-login" || step === "verify-reset-code" ? (
            <>
              <p className="verification-hint">
                {step === "verify-reset-code"
                  ? "If an active account exists, enter the 6-digit code sent to your email."
                  : `Enter the 6-digit code sent to ${form.email}.`}
              </p>
              <OtpCodeInput value={form.code || ""} onChange={updateCode} />
            </>
          ) : step === "new-password" ? (
            <>
              <label>
                New password
                <input name="password" type={showPasswords ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={update} required minLength={8} />
              </label>
              <label>
                Confirm password
                <input name="confirmPassword" type={showPasswords ? "text" : "password"} autoComplete="new-password" value={form.confirmPassword} onChange={update} required minLength={8} />
              </label>
              <label className="show-password-option">
                <input type="checkbox" checked={showPasswords} onChange={(event) => setShowPasswords(event.target.checked)} />
                Show passwords
              </label>
            </>
          ) : (
            <>
              {mode === "register" && (
                <label>
                  Name
                  <input name="name" value={form.name} onChange={update} autoComplete="name" required />
                </label>
              )}
              <label>
                Email
                <input name="email" type="email" value={form.email} onChange={update} autoComplete="email" required />
              </label>
              {mode === "register" && (
                <label>
                  Contact number
                  <span className="phone-input">
                    <span aria-hidden="true">+91</span>
                    <input name="phoneNumber" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" maxLength={10} value={form.phoneNumber} onChange={update} aria-label="Contact number" required />
                  </span>
                </label>
              )}
              {mode !== "forgot" && (
                <label>
                  Password
                  <input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={form.password} onChange={update} required minLength={mode === "register" ? 8 : undefined} />
                </label>
              )}
              {mode === "register" && (
                <label>
                  User Type
                  <select name="role" value={form.role} onChange={update}>
                    <option>Domestic</option>
                    <option>Enterprise</option>
                  </select>
                </label>
              )}
            </>
          )}
          {notice && <p className="form-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button full" type="submit" disabled={loading}>
            {loading ? "Please wait…"
              : step === "verify-registration" ? "Verify email and create account"
                : step === "verify-login" ? "Verify and sign in"
                  : step === "verify-reset-code" ? "Verify code"
                    : step === "new-password" ? "Reset password"
                      : mode === "register" ? "Create account"
                        : mode === "forgot" ? "Send verification code" : "Continue"}
          </button>
        </form>
        {step === "verify-registration" || step === "verify-login" || step === "verify-reset-code" ? (
          <button className="text-button" type="button" onClick={resendCode} disabled={loading || resendSeconds > 0}>
            {resendSeconds > 0 ? `Resend code in ${formatCountdown(resendSeconds)}` : "Resend code"}
          </button>
        ) : mode === "login" ? (
          <>
            <button className="text-button forgot-password-link" type="button" onClick={() => changeMode("forgot")}>Forgot password?</button>
            <button className="text-button" type="button" onClick={() => changeMode("register")}>New to VoltWise? Create account</button>
          </>
        ) : mode === "forgot" ? (
          <button className="text-button" type="button" onClick={() => changeMode("login")}>Back to sign in</button>
        ) : (
          <button className="text-button" type="button" onClick={() => changeMode("login")}>Already have an account? Sign in</button>
        )}
      </section>
    </div>
  );
}
