import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

function ForgotPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const defaultRole = new URLSearchParams(location.search).get("role") || "patient";
  const [role, setRole] = useState(defaultRole);
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!phone.trim()) {
      setMessage("Please enter your phone number.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/auth/password/forgot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to create reset request.");
      if (data.reset_token) {
        const resetRole = data.role || role;
        navigate(`/reset-password?role=${resetRole}&token=${encodeURIComponent(data.reset_token)}`);
        return;
      }
      setMessage(data.message);
    } catch (error) {
      if (error.message.includes("belongs to a caregiver")) {
        setRole("caregiver");
      } else if (error.message.includes("belongs to a patient")) {
        setRole("patient");
      }
      setMessage(error.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ color: "#24756f", marginTop: 0 }}>Reset your password</h1>
        <p style={{ color: "#6b7a82", lineHeight: 1.6 }}>
          Enter the phone number linked to your MemoCare account.
        </p>
        <label style={labelStyle}>Account type</label>
        <select value={role} onChange={(event) => setRole(event.target.value)} style={inputStyle}>
          <option value="patient">Patient</option>
          <option value="caregiver">Caregiver</option>
        </select>
        <label style={labelStyle}>Phone number</label>
        <input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" style={inputStyle} placeholder="Enter your phone number" required />
        {message && <p style={{ color: "#24756f", lineHeight: 1.5 }}>{message}</p>}
        <button type="submit" disabled={loading} style={buttonStyle}>{loading ? "Creating reset request..." : "Continue"}</button>
        <button type="button" onClick={() => navigate(role === "patient" ? "/login/patient" : "/login/caregiver")} style={linkButtonStyle}>Back to login</button>
      </form>
    </div>
  );
}

const pageStyle = { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f4f8f7", padding: "20px", fontFamily: "Arial, Helvetica, sans-serif" };
const cardStyle = { width: "100%", maxWidth: "500px", background: "#fff", padding: "40px", borderRadius: "22px", boxShadow: "0 10px 35px rgba(0,0,0,0.08)", boxSizing: "border-box" };
const labelStyle = { display: "block", marginTop: "18px", color: "#263640" };
const inputStyle = { width: "100%", padding: "14px", marginTop: "8px", borderRadius: "10px", border: "1px solid #d6dedc", fontSize: "16px", boxSizing: "border-box" };
const buttonStyle = { width: "100%", marginTop: "24px", padding: "14px", border: "none", borderRadius: "10px", background: "#24756f", color: "#fff", fontSize: "16px", fontWeight: "bold", cursor: "pointer" };
const linkButtonStyle = { width: "100%", marginTop: "12px", padding: "12px", border: "none", background: "transparent", color: "#24756f", cursor: "pointer" };

export default ForgotPassword;
