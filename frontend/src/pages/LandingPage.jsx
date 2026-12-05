import { useState } from "react";
import ContactSection from "../features/contact/ContactSection";
import HouseEnergyIllustration from "./home/HouseEnergyIllustration";
import SiteFooter from "../components/shared/SiteFooter";
import VoltWiseLogo from "../components/shared/VoltWiseLogo";

export default function LandingPage({ openModal, api }) {
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <main className="landing-page">
      <nav className="nav landing-nav">
        <VoltWiseLogo />
        <div className="nav-actions">
          <button className="text-button nav-button" type="button" onClick={() => openModal("login")}>Sign in</button>
          <button className="primary-button" type="button" onClick={() => openModal("register")}>Create account</button>
          <button className="contact-nav-button" type="button" onClick={() => setContactOpen(true)}>Contact Us</button>
        </div>
      </nav>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span aria-hidden="true">ϟ</span> Smart appliance intelligence</p>
          <h1>Monitor electricity. <span>Reduce waste.</span></h1>
          <p className="hero-description">
            VoltWise connects appliance-level sensors to clear, real-time energy insights across homes and buildings.
          </p>
          <button className="primary-button hero-button" type="button" onClick={() => openModal("register")}>
            Start monitoring <span aria-hidden="true">ϟ</span>
          </button>
        </div>
        <HouseEnergyIllustration />
      </section>
      {contactOpen && <ContactSection api={api} onClose={() => setContactOpen(false)} />}
      <SiteFooter api={api} />
    </main>
  );
}
