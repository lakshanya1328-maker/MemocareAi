import { useState } from "react";
import { useNavigate } from "react-router-dom";

function CaregiverRegister() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/auth/caregiver/register",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            full_name: fullName,
            phone: phone,
            password: password
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.detail || "Caregiver registration failed"
        );
        return;
      }

      console.log("Caregiver registered:", data);

      // Save caregiver ID
      if (data.caregiver_id) {
        localStorage.setItem(
          "memoCareCaregiverId",
          data.caregiver_id
        );
      }

      setSuccess(
        "Caregiver registered successfully!"
      );

      // Go to caregiver dashboard
      setTimeout(() => {
        navigate("/caregiver-dashboard");
      }, 1000);

    } catch (error) {
      console.error("Registration error:", error);

      setMessage(
        "Cannot connect to backend. Make sure FastAPI is running."
      );

    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "15px",
    borderRadius: "12px",
    border: "1px solid #d6dedc",
    fontSize: "16px",
    boxSizing: "border-box",
    marginTop: "8px",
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
          maxWidth: "600px",
          background: "#ffffff",
          padding: "40px",
          borderRadius: "22px",
          boxShadow:
            "0 10px 35px rgba(0,0,0,0.08)"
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
              fontSize: "34px"
            }}
          >
            ❤️ Caregiver Registration
          </h1>

          <p
            style={{
              color: "#6b7a82",
              margin: 0,
              fontSize: "16px"
            }}
          >
            Create your MemoCare caregiver account
          </p>
        </div>

        {/* FORM */}

        <form onSubmit={handleSubmit}>
          {/* FULL NAME */}

          <div>
            <label
              style={{
                fontSize: "17px",
                color: "#263640"
              }}
            >
              Full Name
            </label>

            <input
              type="text"
              value={fullName}
              onChange={(e) =>
                setFullName(e.target.value)
              }
              required
              placeholder="Enter full name"
              style={inputStyle}
            />
          </div>

          {/* PHONE */}

          <div
            style={{
              marginTop: "22px"
            }}
          >
            <label
              style={{
                fontSize: "17px",
                color: "#263640"
              }}
            >
              Phone Number
            </label>

            <input
              type="tel"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value)
              }
              required
              placeholder="Enter phone number"
              style={inputStyle}
            />
          </div>

          {/* PASSWORD */}

          <div
            style={{
              marginTop: "22px"
            }}
          >
            <label
              style={{
                fontSize: "17px",
                color: "#263640"
              }}
            >
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
              placeholder="Create password"
              style={inputStyle}
            />
          </div>

          {/* ERROR */}

          {message && (
            <p
              style={{
                color: "#c0392b",
                textAlign: "center",
                marginTop: "22px",
                fontSize: "16px"
              }}
            >
              {message}
            </p>
          )}

          {/* SUCCESS */}

          {success && (
            <p
              style={{
                color: "#24756f",
                textAlign: "center",
                marginTop: "22px",
                fontSize: "16px",
                fontWeight: "bold"
              }}
            >
              {success}
            </p>
          )}

          {/* REGISTER BUTTON */}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              marginTop: "28px",
              padding: "16px",
              border: "none",
              borderRadius: "12px",
              background:
                loading
                  ? "#8ab5b0"
                  : "#24756f",
              color: "white",
              fontSize: "17px",
              fontWeight: "bold",
              cursor:
                loading
                  ? "not-allowed"
                  : "pointer"
            }}
          >
            {loading
              ? "Registering..."
              : "❤️ Register as Caregiver"}
          </button>
        </form>

        {/* LOGIN */}

        <div
          style={{
            textAlign: "center",
            marginTop: "28px",
            color: "#6b7a82",
            fontSize: "16px"
          }}
        >
          Already have a caregiver account?{" "}

          <span
            onClick={() =>
              navigate("/caregiver-login")
            }
            style={{
              color: "#24756f",
              fontWeight: "bold",
              cursor: "pointer"
            }}
          >
            Login
          </span>
        </div>

        {/* BACK */}

        <div
          style={{
            textAlign: "center",
            marginTop: "18px"
          }}
        >
          <button
            onClick={() =>
              navigate("/register")
            }
            style={{
              border: "none",
              background: "transparent",
              color: "#6b7a82",
              cursor: "pointer",
              fontSize: "15px"
            }}
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}

export default CaregiverRegister;