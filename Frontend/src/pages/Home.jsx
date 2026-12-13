import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import Icon from "../Icon";

function Home() {
  const navigate = useNavigate();

  const handleProfileClick = () => {
    const patientId = localStorage.getItem("memoCarePatientId");

    if (patientId) {
      navigate("/profile");
    } else {
      navigate("/register");
    }
  };

  return (
    <div className="home-page">
      {/* NAVBAR */}
      <nav className="navbar">
        <div
          className="logo clickable"
          onClick={() => navigate("/")}
        >
          <span className="logo-icon">
            <BrandMark />
          </span>
          <span>MemoCare AI</span>
        </div>

        <div className="navbar-actions">
          <button
            className="nav-link"
            onClick={() => navigate("/")}
          >
            Home
          </button>

          <button
            className="nav-link"
            onClick={() =>
              document
                .getElementById("how-it-works")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            How it works
          </button>

          <button
            className="profile-button"
            onClick={handleProfileClick}
            title="View Profile"
          >
            <span className="profile-avatar">
              <Icon name="user" size={19} />
            </span>
            <span className="profile-text">Profile</span>
          </button>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <div className="tag">
            AI-POWERED MEMORY CARE
          </div>

          <div className="hero-copy">
            <h1>
              Supporting Memory.
              <br />
              <span className="hero-highlight">Connecting Lives.</span>
            </h1>

            <p>
              MemoCare AI helps support people with memory challenges
              through AI-assisted MRI analysis, personalized memory
              management, family connections and daily care support.
            </p>

            <div className="hero-buttons">
              <button
                className="primary-button"
                onClick={() => navigate("/upload-mri")}
              >
                Analyze MRI with AI
              </button>

              <button
                className="secondary-button"
                onClick={() => navigate("/register")}
              >
                Get Started
              </button>
            </div>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-back" />
          <div className="hero-orbit hero-orbit-front" />
          <div className="hero-orb">
            <BrandMark />
          </div>
          <div className="hero-glass-card">
            <span className="hero-card-kicker">MEMOCARE AI</span>
            <strong>Care, made personal.</strong>
            <span className="hero-card-caption">A little more connected, every day.</span>
            <span className="hero-card-indicator">
              <i />
              Here for your family
            </span>
          </div>
          <span className="hero-sparkle hero-sparkle-one">✦</span>
          <span className="hero-sparkle hero-sparkle-two">✧</span>
        </div>
      </section>

      <section className="home-features" aria-labelledby="home-features-title">
        <div className="home-features-heading">
          <span className="section-tag">ONE SUPPORTIVE SPACE</span>
          <h2 id="home-features-title">Care that feels connected</h2>
          <p>Thoughtful tools for the little moments that make every day easier.</p>
        </div>

        <div className="home-features-grid">
          <button
            type="button"
            className="home-feature-card"
            onClick={() => navigate("/upload-mri")}
          >
            <span className="home-feature-icon"><Icon name="scan" size={25} /></span>
            <span className="home-feature-copy">
              <strong>AI-assisted MRI insights</strong>
              <span>Explore an image with supportive, easy-to-understand results.</span>
            </span>
            <span className="home-feature-arrow" aria-hidden="true">↗</span>
          </button>

          <button
            type="button"
            className="home-feature-card"
            onClick={() => navigate("/login/patient")}
          >
            <span className="home-feature-icon"><Icon name="routine" size={25} /></span>
            <span className="home-feature-copy">
              <strong>Gentle daily routines</strong>
              <span>Keep medicines and reminders in one calm, simple place.</span>
            </span>
            <span className="home-feature-arrow" aria-hidden="true">↗</span>
          </button>

          <button
            type="button"
            className="home-feature-card"
            onClick={() => navigate("/login/patient")}
          >
            <span className="home-feature-icon"><Icon name="memory" size={25} /></span>
            <span className="home-feature-copy">
              <strong>Memories worth revisiting</strong>
              <span>Keep familiar photos and meaningful moments close.</span>
            </span>
            <span className="home-feature-arrow" aria-hidden="true">↗</span>
          </button>

          <button
            type="button"
            className="home-feature-card"
            onClick={() => navigate("/login/caregiver")}
          >
            <span className="home-feature-icon"><Icon name="family" size={25} /></span>
            <span className="home-feature-copy">
              <strong>Family, in the loop</strong>
              <span>Support connection between patients and their caregivers.</span>
            </span>
            <span className="home-feature-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <span className="section-tag">
            HOW IT WORKS
          </span>

          <h2>
            Simple, supportive and easy to use
          </h2>
        </div>

        <div className="steps-grid">

          <div className="step-card">
            <div className="step-number">
              <Icon name="scan" size={22} />
            </div>

            <h3>
              Upload MRI
            </h3>

            <p>
              Upload an MRI image securely for AI-assisted analysis.
            </p>
          </div>

          <div className="step-card">
            <div className="step-number">
              <Icon name="user" size={22} />
            </div>

            <h3>
              Create Profile
            </h3>

            <p>
              Add personal details, family members, routines and
              important places.
            </p>
          </div>

          <div className="step-card">
            <div className="step-number">
              <Icon name="family" size={22} />
            </div>

            <h3>
              Stay Connected
            </h3>

            <p>
              Manage memories, medicines and daily activities in one
              place.
            </p>
          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-logo">
          <BrandMark className="brand-mark-footer" />
          <span>MemoCare AI</span>
        </div>

        <p>
          Supporting memory. Connecting lives.
        </p>
      </footer>
    </div>
  );
}

export default Home;