import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function Profile() {
  const navigate = useNavigate();

  const [patientId, setPatientId] = useState("");
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [listDrafts, setListDrafts] = useState({
    important_family_members: "",
    important_places: "",
    favourite_activities: ""
  });

  useEffect(() => {
    const id = localStorage.getItem("memoCarePatientId");

    if (!id) {
      navigate("/");
      return;
    }

    setPatientId(id);

    fetch(`${API_BASE_URL}/patients/${id}`)
      .then((response) => response.json())
      .then((data) => {
        if (data.status === "success") {
          setPatient({
            ...data.patient,
            caregiver_phone: data.patient.caregiver_phones?.join(", ") || data.patient.caregiver_phone || ""
          });
          setListDrafts({
            important_family_members: (data.patient.important_family_members || []).join("\n"),
            important_places: (data.patient.important_places || []).join("\n"),
            favourite_activities: (data.patient.favourite_activities || []).join("\n")
          });
        } else {
          setMessage("Unable to load patient profile.");
        }
      })
      .catch((error) => {
        console.error(error);
        setMessage("Unable to load patient profile.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setPatient((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleListChange = (field, value) => {
    setListDrafts((previous) => ({ ...previous, [field]: value }));
  };

  const parseListDraft = (value) => value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!patientId || !patient) {
      setMessage("Patient profile not found.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const updateData = {
        full_name: patient.full_name || "",
        preferred_name: patient.preferred_name || "",
        age: Number(patient.age) || 0,
        gender: patient.gender || "",
        email: patient.email || "",
        phone: patient.phone || "",
        city: patient.city || "",
        caregiver_name: patient.caregiver_name || "",
        caregiver_relationship:
          patient.caregiver_relationship || "",
        caregiver_phone:
          patient.caregiver_phone || "",
        important_family_members:
          parseListDraft(listDrafts.important_family_members),
        important_places:
          parseListDraft(listDrafts.important_places),
        favourite_activities:
          parseListDraft(listDrafts.favourite_activities),
        preferred_language:
          patient.preferred_language || "",
        daily_routine:
          patient.daily_routine || ""
      };

      const response = await fetch(
        `${API_BASE_URL}/patients/${patientId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(updateData)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to update profile"
        );
      }

      if (data.patient) {
        setPatient(data.patient);
      }

      setMessage(
        "Profile updated successfully! ✅"
      );

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        className="profile-loading"
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#f4f8f7",
          fontFamily: "Arial, sans-serif",
          fontSize: "20px"
        }}
      >
        Loading profile...
      </div>
    );
  }

  if (!patient) {
    return (
      <div
        className="profile-page"
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          justifyContent: "center",
          alignItems: "center",
          background: "#f4f8f7",
          fontFamily: "Arial, sans-serif",
          fontSize: "20px"
        }}
      >
        <p>Could not load patient profile.</p>

        <button
          onClick={() => navigate("/dashboard")}
          style={{
            border: "none",
            padding: "12px 20px",
            borderRadius: "10px",
            cursor: "pointer",
            background: "#24756f",
            color: "white"
          }}
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const inputStyle = {
    width: "100%",
    padding: "13px",
    borderRadius: "10px",
    border: "1px solid #ccd6dc",
    fontSize: "15px",
    boxSizing: "border-box",
    marginTop: "7px"
  };

  const labelStyle = {
    fontWeight: "bold",
    color: "#34434c",
    display: "block"
  };

  const sectionStyle = {
    background: "#f7faf9",
    padding: "25px",
    borderRadius: "15px",
    marginBottom: "22px"
  };

  return (
    <div
      className="profile-page"
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",
        padding: "30px",
        boxSizing: "border-box",
        fontFamily:
          "Arial, Helvetica, sans-serif"
      }}
    >
      <div
        className="profile-content"
        style={{
          maxWidth: "950px",
          margin: "0 auto"
        }}
      >
        <button
          className="profile-back-button"
          onClick={() => navigate("/dashboard")}
          style={{
            border: "none",
            background: "#ffffff",
            padding: "12px 20px",
            borderRadius: "10px",
            cursor: "pointer",
            fontSize: "16px",
            marginBottom: "25px",
            boxShadow:
              "0 4px 15px rgba(0,0,0,0.08)"
          }}
        >
          ← Back to Dashboard
        </button>

        <div
          className="profile-panel"
          style={{
            background: "#ffffff",
            borderRadius: "20px",
            padding: "35px",
            boxShadow:
              "0 10px 35px rgba(0,0,0,0.10)"
          }}
        >
          <div
            style={{
              textAlign: "center",
              marginBottom: "35px"
            }}
          >
            <div className="profile-hero-icon" aria-hidden="true">
              <Icon name="user" size={30} />
            </div>

            <h1
              style={{
                color: "#263640",
                marginBottom: "10px"
              }}
            >
              Patient Profile
            </h1>

            <p
              style={{
                color: "#65727d"
              }}
            >
              Update your personal and memory support information.
            </p>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="profile-section" style={sectionStyle}>
              <h2
                className="profile-section-heading"
                style={{
                  marginTop: "0",
                  color: "#24756f"
                }}
              >
                <Icon name="user" size={20} /> Personal Information
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(250px, 1fr))",
                  gap: "18px"
                }}
              >
                <div>
                  <label style={labelStyle}>
                    Full Name
                  </label>

                  <input
                    style={inputStyle}
                    name="full_name"
                    value={patient.full_name || ""}
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Preferred Name
                  </label>

                  <input
                    style={inputStyle}
                    name="preferred_name"
                    value={
                      patient.preferred_name || ""
                    }
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Age
                  </label>

                  <input
                    style={inputStyle}
                    type="number"
                    name="age"
                    value={patient.age || ""}
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Gender
                  </label>

                  <select
                    style={inputStyle}
                    name="gender"
                    value={patient.gender || ""}
                    onChange={handleChange}
                  >
                    <option value="">
                      Select Gender
                    </option>

                    <option value="Female">
                      Female
                    </option>

                    <option value="Male">
                      Male
                    </option>

                    <option value="Other">
                      Other
                    </option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>
                    Email
                  </label>

                  <input
                    style={inputStyle}
                    type="email"
                    name="email"
                    value={patient.email || ""}
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Phone
                  </label>

                  <input
                    style={inputStyle}
                    name="phone"
                    value={patient.phone || ""}
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    City
                  </label>

                  <input
                    style={inputStyle}
                    name="city"
                    value={patient.city || ""}
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Preferred Language
                  </label>

                  <select
                    style={inputStyle}
                    name="preferred_language"
                    value={
                      patient.preferred_language ||
                      ""
                    }
                    onChange={handleChange}
                  >
                    <option value="">
                      Select Language
                    </option>

                    <option value="English">
                      English
                    </option>

                    <option value="Tamil">
                      Tamil
                    </option>

                    <option value="Tunglish">
                      Tunglish
                    </option>
                  </select>
                </div>
              </div>
            </div>

            <div className="profile-section" style={sectionStyle}>
              <h2
                className="profile-section-heading"
                style={{
                  marginTop: "0",
                  color: "#24756f"
                }}
              >
                <Icon name="family" size={20} /> Caregiver Information
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(250px, 1fr))",
                  gap: "18px"
                }}
              >
                <div>
                  <label style={labelStyle}>
                    Caregiver Name
                  </label>

                  <input
                    style={inputStyle}
                    name="caregiver_name"
                    value={
                      patient.caregiver_name || ""
                    }
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Relationship
                  </label>

                  <input
                    style={inputStyle}
                    name="caregiver_relationship"
                    value={
                      patient.caregiver_relationship ||
                      ""
                    }
                    onChange={handleChange}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Caregiver Phone
                  </label>

                  <input
                    style={inputStyle}
                    name="caregiver_phone"
                    value={
                      patient.caregiver_phone || ""
                    }
                    onChange={handleChange}
                    placeholder="One or more phone numbers, separated by commas"
                  />
                  <small style={{ display: "block", marginTop: "7px", color: "#65727d" }}>
                    Add multiple registered caregiver numbers separated by commas or new lines.
                  </small>
                </div>
              </div>
            </div>

            <div className="profile-section" style={sectionStyle}>
              <h2
                className="profile-section-heading"
                style={{
                  marginTop: "0",
                  color: "#24756f"
                }}
              >
                <Icon name="memory" size={20} /> Important Memories
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(250px, 1fr))",
                  gap: "18px"
                }}
              >
                <div>
                  <label style={labelStyle}>
                    Important People
                  </label>

                  <textarea
                    style={inputStyle}
                    value={
                      listDrafts.important_family_members
                    }
                    onChange={(e) =>
                      handleListChange(
                        "important_family_members",
                        e.target.value
                      )
                    }
                    placeholder="One person per line, e.g. Daughter, Son"
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Important Places
                  </label>

                  <textarea
                    style={inputStyle}
                    value={
                      listDrafts.important_places
                    }
                    onChange={(e) =>
                      handleListChange(
                        "important_places",
                        e.target.value
                      )
                    }
                    placeholder="One place per line, e.g. Home, Temple"
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Favourite Activities
                  </label>

                  <textarea
                    style={inputStyle}
                    value={
                      listDrafts.favourite_activities
                    }
                    onChange={(e) =>
                      handleListChange(
                        "favourite_activities",
                        e.target.value
                      )
                    }
                    placeholder="One activity per line, e.g. Walking, Music"
                  />
                </div>
              </div>
            </div>

            <div className="profile-section" style={sectionStyle}>
              <h2
                className="profile-section-heading"
                style={{
                  marginTop: "0",
                  color: "#24756f"
                }}
              >
                <Icon name="routine" size={20} /> Daily Routine
              </h2>

              <textarea
                style={{
                  ...inputStyle,
                  minHeight: "120px",
                  resize: "vertical"
                }}
                name="daily_routine"
                value={
                  patient.daily_routine || ""
                }
                onChange={handleChange}
                placeholder="One routine per line, e.g. 08:00 - Breakfast, 09:00 - Take tablet, 13:00 - Lunch, 21:00 - Sleep"
              />
            </div>

            {message && (
              <div
                style={{
                  padding: "15px",
                  borderRadius: "10px",
                  marginBottom: "20px",
                  background:
                    message.includes(
                      "successfully"
                    )
                      ? "#e8f7ef"
                      : "#fff3f3",
                  color:
                    message.includes(
                      "successfully"
                    )
                      ? "#24756f"
                      : "#c0392b"
                }}
              >
                {message}
              </div>
            )}

            <button
              className="premium-button profile-save-button"
              type="submit"
              disabled={saving}
              style={{
                width: "100%",
                padding: "16px",
                border: "none",
                borderRadius: "10px",
                cursor: saving
                  ? "not-allowed"
                  : "pointer",
                fontSize: "17px",
                fontWeight: "bold",
                background: "#24756f",
                color: "white"
              }}
            >
              {saving
                ? "Saving Profile..."
                : "Save Profile 💾"}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}

export default Profile;