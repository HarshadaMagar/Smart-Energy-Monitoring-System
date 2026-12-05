import { useRef } from "react";

const OTP_LENGTH = 6;

export default function OtpCodeInput({ value = "", onChange }) {
  const inputs = useRef([]);

  function updateFrom(index, rawValue) {
    const digits = rawValue.replace(/\D/g, "").slice(0, OTP_LENGTH - index);
    if (!digits) {
      const next = Array.from({ length: OTP_LENGTH }, (_, position) => value[position] || "");
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    const next = Array.from({ length: OTP_LENGTH }, (_, position) => value[position] || "");
    [...digits].forEach((digit, offset) => {
      next[index + offset] = digit;
    });
    onChange(next.join(""));
    inputs.current[Math.min(index + digits.length, OTP_LENGTH - 1)]?.focus();
  }

  function handlePaste(index, event) {
    const pastedDigits = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pastedDigits) return;
    event.preventDefault();
    updateFrom(index, pastedDigits);
  }

  function handleKeyDown(index, event) {
    if (event.key === "Backspace" && !value[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  }

  return (
    <fieldset className="otp-code-field">
      <legend className="otp-code-label">Email verification code</legend>
      <div className="otp-inputs">
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <input
            key={index}
            ref={(element) => { inputs.current[index] = element; }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Verification code digit ${index + 1} of ${OTP_LENGTH}`}
            maxLength={index === 0 ? OTP_LENGTH : 1}
            pattern="[0-9]"
            value={value[index] || ""}
            onChange={(event) => updateFrom(index, event.target.value)}
            onPaste={(event) => handlePaste(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            required
          />
        ))}
      </div>
    </fieldset>
  );
}
