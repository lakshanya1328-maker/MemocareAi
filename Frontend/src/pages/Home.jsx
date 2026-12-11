import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";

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
            <span className="profile-avatar">👤</span>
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
              1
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
              2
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
              3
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