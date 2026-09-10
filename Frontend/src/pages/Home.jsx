import { useNavigate } from "react-router-dom";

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
          <span className="logo-icon">🧠</span>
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
            onClick={() => navigate("/upload-mri")}
          >
            MRI Analysis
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

          <h1>
            Supporting Memory.
            <br />
            Connecting Lives.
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
      </section>

      {/* FEATURES SECTION */}
      <section className="features-section">
        <div className="section-heading">
          <span className="section-tag">
            MEMOCARE FEATURES
          </span>

          <h2>
            Everything needed for better memory support
          </h2>

          <p>
            A simple and supportive platform designed to help patients,
            caregivers and families stay connected.
          </p>
        </div>

        <div className="features-grid">

          {/* FEATURE 1 */}
          <div className="feature-card">
            <div className="feature-icon">
              🧠
            </div>

            <h3>
              AI MRI Analysis
            </h3>

            <p>
              AI-assisted MRI classification helps provide insights
              that can support personalized memory care.
            </p>

            <button
              className="feature-link"
              onClick={() => navigate("/upload-mri")}
            >
              Analyze MRI →
            </button>
          </div>

          {/* FEATURE 2 */}
          <div className="feature-card">
            <div className="feature-icon">
              💗
            </div>

            <h3>
              Personalized Care
            </h3>

            <p>
              Create a personalized profile including memories,
              routines, important people and meaningful places.
            </p>

            <button
              className="feature-link"
              onClick={() => navigate("/register")}
            >
              Create Profile →
            </button>
          </div>

          {/* FEATURE 3 */}
          <div className="feature-card">
            <div className="feature-icon">
              👨‍👩‍👧
            </div>

            <h3>
              Family Support
            </h3>

            <p>
              Keep important people, favourite activities and
              meaningful memories connected in one secure place.
            </p>

            <button
              className="feature-link"
              onClick={() => {
                const patientId =
                  localStorage.getItem("memoCarePatientId");

                if (patientId) {
                  navigate("/dashboard");
                } else {
                  navigate("/register");
                }
              }}
            >
              Explore MemoCare →
            </button>
          </div>

        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section">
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

      {/* CTA */}
      <section className="home-cta">
        <div className="cta-content">
          <div>
            <h2>
              Start your personalized memory care journey
            </h2>

            <p>
              MemoCare AI brings memory support, family connection
              and personalized care together.
            </p>
          </div>

          <button
            className="primary-button cta-button"
            onClick={() => {
              const patientId =
                localStorage.getItem("memoCarePatientId");

              if (patientId) {
                navigate("/dashboard");
              } else {
                navigate("/register");
              }
            }}
          >
            Open MemoCare
          </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-logo">
          🧠 MemoCare AI
        </div>

        <p>
          Supporting memory. Connecting lives.
        </p>
      </footer>
    </div>
  );
}

export default Home;