import { useState } from "react";
import ContactSection from "../../features/contact/ContactSection";

const PRIVACY_URL = import.meta.env.VITE_PRIVACY_POLICY_URL || "#privacy-policy";
const TERMS_URL = import.meta.env.VITE_TERMS_URL || "#terms-and-conditions";
const INSTAGRAM_URL = import.meta.env.VITE_INSTAGRAM_URL || "#home";
const LINKEDIN_URL = import.meta.env.VITE_LINKEDIN_URL || "#home";
const GITHUB_URL = import.meta.env.VITE_GITHUB_URL || "#home";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "your-email@example.com";
const CONTACT_PHONE = import.meta.env.VITE_CONTACT_PHONE || "+91 XXXXX XXXXX";

function SocialIcon({ type }) {
  if (type === "instagram") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="18" cy="6" r="1" className="social-icon-fill" />
      </svg>
    );
  }
  if (type === "linkedin") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 9v10M5 5v.1M10 19v-6a4 4 0 0 1 8 0v6m-8-10v10" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 19c-4 1-4-2-6-2m12 4v-3.5a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.7 4.7 0 0 0-1.3-3.3 4.3 4.3 0 0 0-.1-3.3s-1-.3-3.4 1.3a11.7 11.7 0 0 0-6.2 0C5.3 1 4.3 1.3 4.3 1.3a4.3 4.3 0 0 0-.1 3.3A4.7 4.7 0 0 0 3 7.9c0 4.7 2.8 5.7 5.5 6a3 3 0 0 0-.8 2.3V21" />
    </svg>
  );
}

export default function SiteFooter({ api }) {
  const [contactOpen, setContactOpen] = useState(false);
  const phoneHref = CONTACT_PHONE.replace(/[^\d+]/g, "");

  return (
    <>
      <footer className="site-footer" id="footer">
        <div className="footer-brand">
          <a className="footer-logo" href="#home" aria-label="VoltWise home">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <polygon points="24,2 43,13 43,35 24,46 5,35 5,13" />
              <path d="m27 8-12 19h8l-3 13 15-20h-8z" />
            </svg>
            <strong>VoltWise</strong>
          </a>
          <span>Know where every watt goes.</span>
        </div>
        <div className="footer-contacts">
          <a href={`mailto:${CONTACT_EMAIL}`} aria-label={`Email ${CONTACT_EMAIL}`}>
            <span aria-hidden="true">✉</span>{CONTACT_EMAIL}
          </a>
          <a href={`tel:${phoneHref}`} aria-label={`Call ${CONTACT_PHONE}`}>
            <span aria-hidden="true">☎</span>{CONTACT_PHONE}
          </a>
        </div>
        <nav className="footer-links" aria-label="Footer navigation">
          <a href="#home">Home</a>
          <a href="#about">About Us</a>
          <button type="button" onClick={() => setContactOpen(true)}>Contact Us</button>
          <a href={PRIVACY_URL}>Privacy Policy</a>
          <a href={TERMS_URL}>Terms &amp; Conditions</a>
        </nav>
        <div className="footer-socials" aria-label="Social links">
          <a href={INSTAGRAM_URL} aria-label="Instagram"><SocialIcon type="instagram" /></a>
          <a href={LINKEDIN_URL} aria-label="LinkedIn"><SocialIcon type="linkedin" /></a>
          <a href={GITHUB_URL} aria-label="GitHub"><SocialIcon type="github" /></a>
        </div>
        <small className="footer-copyright">© 2026 VoltWise. All rights reserved.</small>
      </footer>
      {contactOpen && <ContactSection api={api} onClose={() => setContactOpen(false)} />}
    </>
  );
}
