import OtpCodeInput from "./OtpCodeInput";

export default function RegistrationVerification({ email, code, onCodeChange }) {
  return (
    <>
      <p className="verification-hint">
        Enter the 6-digit code sent to {email} to verify your account.
      </p>
      <OtpCodeInput value={code} onChange={onCodeChange} />
    </>
  );
}
