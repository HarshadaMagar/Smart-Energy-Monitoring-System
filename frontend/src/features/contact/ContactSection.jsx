import { useState } from "react";

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "your-email@example.com";
const CONTACT_PHONE = import.meta.env.VITE_CONTACT_PHONE || "+91 XXXXX XXXXX";

function ContactIcon({ type }) {
  if (type === "email") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 5 5a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

export default function ContactSection({ api, onClose }) {
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone_number: "",
    subject: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const phoneHref = CONTACT_PHONE.replace(/[^\d+]/g, "");

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setStatus({ type: "", message: "" });
    try {
      const result = await api("/api/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ full_name: "", email: "", phone_number: "", subject: "", message: "" });
      setStatus({ type: "success", message: result.message });
    } catch (error) {
      setStatus({ type: "error", message: error.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="contact-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="contact-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" type="button" aria-label="Close contact form" onClick={onClose}>×</button>
        <div className="contact-inner">
        <div className="contact-heading">
          <p className="eyebrow">Get in touch</p>
          <h2 id="contact-title">Contact Us</h2>
          <p>Questions about VoltWise? Send us a note and we’ll be in touch.</p>
        </div>
        <div className="contact-layout">
          <div className="contact-details">
            <a className="contact-detail" href={`mailto:${CONTACT_EMAIL}`}>
              <span className="contact-icon"><ContactIcon type="email" /></span>
              <span><small>Email</small><strong>{CONTACT_EMAIL}</strong></span>
            </a>
            <a className="contact-detail" href={`tel:${phoneHref}`}>
              <span className="contact-icon"><ContactIcon type="phone" /></span>
              <span><small>Phone</small><strong>{CONTACT_PHONE}</strong></span>
            </a>
          </div>

          <form className="contact-form" onSubmit={submit}>
            <div className="contact-form-row">
              <label>
                Full Name
                <input name="full_name" value={form.full_name} onChange={update} maxLength={120} autoComplete="name" required />
              </label>
              <label>
                Email Address
                <input name="email" type="email" value={form.email} onChange={update} maxLength={255} autoComplete="email" required />
              </label>
            </div>
            <div className="contact-form-row">
              <label>
                Phone Number
                <input name="phone_number" type="tel" value={form.phone_number} onChange={update} maxLength={30} autoComplete="tel" required />
              </label>
              <label>
                Subject
                <input name="subject" value={form.subject} onChange={update} maxLength={160} required />
              </label>
            </div>
            <label>
              Message
              <textarea name="message" value={form.message} onChange={update} rows={5} maxLength={5000} required />
            </label>
            {status.message && <p className={`contact-status ${status.type}`} role={status.type === "error" ? "alert" : "status"}>{status.message}</p>}
            <button className="primary-button" type="submit" disabled={loading}>
              {loading ? "Sending…" : "Send Message"}
            </button>
          </form>
        </div>
        </div>
      </section>
    </div>
  );
}
