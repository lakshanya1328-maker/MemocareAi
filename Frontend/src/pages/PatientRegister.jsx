import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function PatientRegister() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [caregiverName, setCaregiverName] = useState("");
  const [caregiverPhone, setCaregiverPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/patient/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            full_name: fullName,
            phone: phone,
            password: password,
            caregiver_name: caregiverName,
            caregiver_phone: caregiverPhone
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.detail || "Patient registration failed"
        );
        return;
      }

      // Save logged-in patient ID
      localStorage.setItem(
        "memoCarePatientId",
        data.patient_id
      );

      setMessage(
        "Patient registered successfully!"
      );

      // After successful registration
      setTimeout(() => {
        navigate("/dashboard");
      }, 1000);

    } catch (error) {
      console.error(error);

      setMessage(
        "Cannot connect to backend. Make sure FastAPI is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "14px",
    borderRadius: "10px",
    border: "1px solid #d6dedc",
    fontSize: "16px",
    boxSizing: "border-box",
    marginTop: "7px",
    outline: "none"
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
          maxWidth: "550px",
          background: "#ffffff",
          padding: "35px",
          borderRadius: "22px",
          boxShadow: "0 10px 35px rgba(0,0,0,0.08)",
          boxSizing: "border-box"
        }}
      >
        {/* BACK */}

        <button
          type="button"
          onClick={() => navigate("/register")}
          style={{
            border: "none",
            background: "transparent",
            color: "#24756f",
            cursor: "pointer",
            fontSize: "15px",
            marginBottom: "20px"
          }}
        >
          ← Back
        </button>

        {/* HEADER */}

        <div
          style={{
            textAlign: "center",
            marginBottom: "30px"
          }}
        >
          <h1
            style={{
              color: "#24756f",
              marginBottom: "8px"
            }}
          >
            <span className="auth-title-icon"><Icon name="user" size={21} /></span>
            <span>Patient Registration</span>
          </h1>

          <p
            style={{
              color: "#6b7a82"
            }}
          >
            Create your MemoCare patient account
          </p>
        </div>

        {/* FORM */}

        <form onSubmit={handleSubmit}>

          {/* FULL NAME */}

          <label>Full Name</label>

          <input
            type="text"
            placeholder="Enter full name"
            value={fullName}
            onChange={(e) =>
              setFullName(e.target.value)
            }
            required
            style={inputStyle}
          />

          {/* PHONE */}

          <div style={{ marginTop: "18px" }}>
            <label>Phone Number</label>

            <input
              type="tel"
              placeholder="Enter phone number"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value)
              }
              required
              style={inputStyle}
            />
          </div>

          {/* PASSWORD */}

          <div style={{ marginTop: "18px" }}>
            <label>Password</label>

            <input
              type="password"
              placeholder="Create password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
              style={inputStyle}
            />
          </div>

          {/* CAREGIVER */}

          <div
            style={{
              marginTop: "25px",
              padding: "20px",
              background: "#f0faf7",
              borderRadius: "14px",
              border: "1px solid #d8eee8"
            }}
          >
            <h3
              style={{
                marginTop: "0",
                color: "#24756f"
              }}
            >
              <span className="inline-icon-heading"><Icon name="family" size={19} /> Connect a Caregiver</span>
            </h3>

            <p
              style={{
                color: "#6b7a82",
                fontSize: "14px",
                lineHeight: "1.5"
              }}
            >
              Enter your caregiver's registered details.
              You can leave this empty and connect later.
            </p>

            <input
              type="text"
              placeholder="Caregiver full name"
              value={caregiverName}
              onChange={(e) =>
                setCaregiverName(e.target.value)
              }
              style={inputStyle}
            />

            <input
              type="tel"
              placeholder="Caregiver phone number"
              value={caregiverPhone}
              onChange={(e) =>
                setCaregiverPhone(e.target.value)
              }
              style={{
                ...inputStyle,
                marginTop: "12px"
              }}
            />
          </div>

          {/* MESSAGE */}

          {message && (
            <p
              style={{
                color: message.toLowerCase().includes("success")
                  ? "#24756f"
                  : "#c0392b",
                textAlign: "center",
                marginTop: "20px",
                fontWeight: "500"
              }}
            >
              {message}
            </p>
          )}

          {/* REGISTER BUTTON */}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              marginTop: "25px",
              padding: "15px",
              border: "none",
              borderRadius: "10px",
              background: loading
                ? "#8bb9b4"
                : "#24756f",
              color: "white",
              fontSize: "16px",
              fontWeight: "bold",
              cursor: loading
                ? "not-allowed"
                : "pointer"
            }}
          >
            {loading
              ? "Creating account..."
              : "Register as Patient"}
          </button>

        </form>

        {/* LOGIN */}

        <p
          style={{
            textAlign: "center",
            marginTop: "25px",
            color: "#6b7a82"
          }}
        >
          Already have an account?{" "}

          <span
            onClick={() => navigate("/login/patient")}
            style={{
              color: "#24756f",
              fontWeight: "bold",
              cursor: "pointer"
            }}
          >
            Login
          </span>
        </p>

      </div>
    </div>
  );
}

export default PatientRegister;