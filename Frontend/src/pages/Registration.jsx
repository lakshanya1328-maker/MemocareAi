import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import Icon from "../Icon";

function Registration() {
  const navigate = useNavigate();

  const mainButtonStyle = {
    width: "100%",
    padding: "18px",
    border: "none",
    borderRadius: "14px",
    cursor: "pointer",
    fontSize: "17px",
    fontWeight: "bold",
    boxSizing: "border-box"
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f4f8f7",
        fontFamily: "Arial, Helvetica, sans-serif",
        padding: "20px",
        boxSizing: "border-box"
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "500px",
          background: "#ffffff",
          padding: "40px",
          borderRadius: "22px",
          boxShadow: "0 10px 35px rgba(0,0,0,0.08)",
          boxSizing: "border-box"
        }}
      >
        {/* HEADER */}

        <div
          style={{
            textAlign: "center",
            marginBottom: "35px"
          }}
        >
          <h1
            style={{
              color: "#24756f",
              margin: "0 0 10px",
              fontSize: "32px"
            }}
          >
            <BrandMark className="brand-mark-heading" />
            MemoCare AI
          </h1>

          <p
            style={{
              color: "#6b7a82",
              margin: 0,
              fontSize: "16px"
            }}
          >
            Create your MemoCare account
          </p>
        </div>

        {/* REGISTER SECTION */}

        <h2
          style={{
            color: "#263640",
            textAlign: "center",
            marginBottom: "22px"
          }}
        >
          Register as
        </h2>

        {/* PATIENT REGISTER */}

        <button
          onClick={() => navigate("/register/patient")}
          style={{
            ...mainButtonStyle,
            background: "#24756f",
            color: "#ffffff",
            marginBottom: "15px"
          }}
        >
          <Icon name="user" size={21} />
          <span>Register as Patient</span>
        </button>

        {/* CAREGIVER REGISTER */}

        <button
          onClick={() => navigate("/register/caregiver")}
          style={{
            ...mainButtonStyle,
            background: "#e7f5f2",
            color: "#24756f",
            border: "1px solid #cfe8e2"
          }}
        >
          <Icon name="caregiver" size={21} />
          <span>Register as Caregiver</span>
        </button>

        {/* LOGIN DIVIDER */}

        <div
          style={{
            marginTop: "30px",
            borderTop: "1px solid #e5e9e8",
            paddingTop: "25px"
          }}
        >
          <p
            style={{
              color: "#6b7a82",
              textAlign: "center",
              marginBottom: "18px",
              fontSize: "16px"
            }}
          >
            Already have an account?
          </p>

          {/* PATIENT LOGIN */}

          <button
            onClick={() => navigate("/login/patient")}
            style={{
              ...mainButtonStyle,
              background: "#ffffff",
              color: "#24756f",
              border: "1px solid #24756f",
              marginBottom: "12px"
            }}
          >
            <Icon name="user" size={19} />
            <span>Login as Patient</span>
          </button>

          {/* CAREGIVER LOGIN */}

          <button
            onClick={() => navigate("/login/caregiver")}
            style={{
              ...mainButtonStyle,
              background: "#e7f5f2",
              color: "#24756f",
              border: "1px solid #cfe8e2"
            }}
          >
            <Icon name="caregiver" size={19} />
            <span>Login as Caregiver</span>
          </button>
        </div>

        {/* BACK HOME */}

        <div
          style={{
            textAlign: "center",
            marginTop: "28px"
          }}
        >
          <button
            type="button"
            onClick={() => navigate("/")}
            style={{
              border: "none",
              background: "transparent",
              color: "#6b7a82",
              cursor: "pointer",
              fontSize: "14px"
            }}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}

export default Registration;