import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const role = params.get("role") || "patient";
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!token) {
      setMessage("This reset link is missing its token.");
      return;
    }
    if (password.length < 6) {
      setMessage("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/auth/password/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, role, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to reset password.");
      setSuccess(true);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ color: "#24756f", marginTop: 0 }}>Choose a new password</h1>
        <p style={{ color: "#6b7a82", lineHeight: 1.6 }}>Resetting your {role} account password.</p>
        <label style={labelStyle}>New password</label>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} style={inputStyle} required minLength={6} />
        <label style={labelStyle}>Confirm new password</label>
        <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} style={inputStyle} required minLength={6} />
        {message && <p style={{ color: success ? "#24756f" : "#c0392b", lineHeight: 1.5 }}>{message}</p>}
        {success ? (
          <button type="button" onClick={() => navigate(role === "patient" ? "/login/patient" : "/login/caregiver")} style={buttonStyle}>Go to login</button>
        ) : (
          <button type="submit" disabled={loading} style={buttonStyle}>{loading ? "Updating password..." : "Reset password"}</button>
        )}
      </form>
    </div>
  );
}

const pageStyle = { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f4f8f7", padding: "20px", fontFamily: "Arial, Helvetica, sans-serif" };
const cardStyle = { width: "100%", maxWidth: "500px", background: "#fff", padding: "40px", borderRadius: "22px", boxShadow: "0 10px 35px rgba(0,0,0,0.08)", boxSizing: "border-box" };
const labelStyle = { display: "block", marginTop: "18px", color: "#263640" };
const inputStyle = { width: "100%", padding: "14px", marginTop: "8px", borderRadius: "10px", border: "1px solid #d6dedc", fontSize: "16px", boxSizing: "border-box" };
const buttonStyle = { width: "100%", marginTop: "24px", padding: "14px", border: "none", borderRadius: "10px", background: "#24756f", color: "#fff", fontSize: "16px", fontWeight: "bold", cursor: "pointer" };

export default ResetPassword;
