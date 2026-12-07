import { useEffect, useState } from "react";
import { api } from "../../services/api";

export default function AuthModal({ mode, setMode, close, onAuth }) {
  const resetToken = new URLSearchParams(window.location.hash.slice(1)).get("reset_token") || "";
  const [form, setForm] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    role: "Domestic",
    resetToken,
  });
  const [step, setStep] = useState(resetToken ? "new-password" : "credentials");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    if (resetToken) {
      window.history.replaceState({}, "", `${window.location.pathname}${window.location.search}`);
    }
  }, [resetToken]);

  function update(event) {
    const { name, value } = event.target;
    setForm({
      ...form,
      [name]: name === "phoneNumber" ? value.replace(/\D/g, "").slice(0, 10) : value,
    });
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setStep("credentials");
    setError("");
    setNotice("");
    setShowPasswords(false);
    setForm({ ...form, password: "", confirmPassword: "", resetToken: "" });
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
      if (step === "new-password") {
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
        const result = await api("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: form.email }),
        });
        setNotice(result.message);
      } else if (mode === "login") {
        const user = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.email, password: form.password, role: form.role }),
        });
        onAuth(user);
      } else {
        const user = await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            phone_number: form.phoneNumber,
            password: form.password,
            role: form.role,
          }),
        });
        onAuth(user);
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
          {step === "new-password" ? "Reset password"
            : mode === "register" ? "Create account"
              : mode === "forgot" ? "Forgot password" : "Sign in"}
        </h2>
        <form onSubmit={submit}>
          {step === "new-password" ? (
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
              {mode === "login" && (
                <label>
                  User Type
                  <select name="role" value={form.role} onChange={update}>
                    <option value="Domestic">Domestic User</option>
                    <option value="Enterprise">Enterprise User</option>
                    <option value="System Admin">System Administrator</option>
                  </select>
                </label>
              )}
              {mode === "register" && (
                <label>
                  User Type
                  <select name="role" value={form.role} onChange={update}>
                    <option value="Domestic">Domestic</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </label>
              )}
            </>
          )}
          {notice && <p className="form-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button full" type="submit" disabled={loading}>
            {loading ? "Please wait…"
              : step === "new-password" ? "Reset password"
                : mode === "register" ? "Create account"
                  : mode === "forgot" ? "Send reset link" : "Continue"}
          </button>
        </form>
        {mode === "login" ? (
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
