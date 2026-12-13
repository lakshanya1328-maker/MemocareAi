import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function Settings() {
  const navigate = useNavigate();

  const [patientId, setPatientId] = useState("");

  const [language, setLanguage] =
    useState("English");

  const [darkMode, setDarkMode] =
    useState(false);

  const [voiceSpeed, setVoiceSpeed] =
    useState("Normal");

  const [notifications, setNotifications] =
    useState(true);

  const [safeZoneLatitude, setSafeZoneLatitude] = useState("");
  const [safeZoneLongitude, setSafeZoneLongitude] = useState("");
  const [safeZoneRadius, setSafeZoneRadius] = useState("500");

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  useEffect(() => {
    const id = localStorage.getItem(
      "memoCarePatientId"
    );

    if (!id) {
      navigate("/");
      return;
    }

    setPatientId(id);

    fetch(
      `${API_BASE_URL}/settings/${id}`
    )
      .then((response) => response.json())
      .then((data) => {
        if (
          data.status === "success" &&
          data.settings
        ) {
          setLanguage(
            data.settings.language || "English"
          );

          setDarkMode(
            data.settings.dark_mode || false
          );

          setVoiceSpeed(
            data.settings.voice_speed ||
              "Normal"
          );

          setNotifications(
            data.settings.notifications ??
              true
          );
          setSafeZoneLatitude(data.settings.safe_zone_latitude ?? "");
          setSafeZoneLongitude(data.settings.safe_zone_longitude ?? "");
          setSafeZoneRadius(data.settings.safe_zone_radius_meters ?? "500");
        }
      })
      .catch((error) => {
        console.error(
          "Error loading settings:",
          error
        );
        setMessage(
          "Unable to load settings."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [navigate]);

  const saveSettings = async (e) => {
    e.preventDefault();

    if (!patientId) {
      setMessage(
        "Patient profile not found."
      );
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const response = await fetch(
        `${API_BASE_URL}/settings/${patientId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            language: language,
            dark_mode: darkMode,
            voice_speed: voiceSpeed,
            notifications: notifications,
            safe_zone_latitude: safeZoneLatitude === "" ? null : Number(safeZoneLatitude),
            safe_zone_longitude: safeZoneLongitude === "" ? null : Number(safeZoneLongitude),
            safe_zone_radius_meters: Number(safeZoneRadius) || 500
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to update settings"
        );
      }

      setMessage(
        "Settings saved successfully! ✅"
      );

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  const saveHomeLocation = async (latitude, longitude) => {
    if (!patientId) return;

    try {
      setSaving(true);
      const response = await fetch(
        `${API_BASE_URL}/settings/${patientId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            dark_mode: darkMode,
            voice_speed: voiceSpeed,
            notifications,
            safe_zone_latitude: Number(latitude),
            safe_zone_longitude: Number(longitude),
            safe_zone_radius_meters: Number(safeZoneRadius) || 500
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to save home location");
      }
      setMessage("Home location saved as your safe zone.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  const useCurrentLocation = () => {
    if (!("geolocation" in navigator)) {
      setMessage("GPS is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(6);
        const longitude = position.coords.longitude.toFixed(6);
        setSafeZoneLatitude(latitude);
        setSafeZoneLongitude(longitude);
        saveHomeLocation(latitude, longitude);
      },
      () => setMessage("Unable to read your location. Please allow location access."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const googleMapsUrl = safeZoneLatitude && safeZoneLongitude
    ? `https://www.google.com/maps/search/?api=1&query=${safeZoneLatitude},${safeZoneLongitude}`
    : "";

  const googleMapsEmbedUrl = safeZoneLatitude && safeZoneLongitude
    ? `https://www.google.com/maps?q=${safeZoneLatitude},${safeZoneLongitude}&z=16&output=embed`
    : "";

  if (loading) {
    return (
      <div
        className="settings-loading"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4f8f7",
          fontFamily: "Arial, sans-serif",
          fontSize: "20px"
        }}
      >
        Loading settings...
      </div>
    );
  }

  return (
    <div
      className={`settings-page${darkMode ? " is-dark" : ""}`}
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
        className="settings-content"
        style={{
          maxWidth: "800px",
          margin: "0 auto"
        }}
      >
        <button
          className="settings-back-button"
          onClick={() =>
            navigate("/dashboard")
          }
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
          className="settings-panel"
          style={{
            background: darkMode
              ? "#263640"
              : "#ffffff",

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
            <div className="settings-hero-icon" aria-hidden="true">
              <Icon name="settings" size={30} />
            </div>

            <h1
              style={{
                margin: "0",
                color: darkMode
                  ? "#ffffff"
                  : "#203040"
              }}
            >
              Settings
            </h1>

            <p
              style={{
                color: darkMode
                  ? "#d6e0e5"
                  : "#65727d",
                fontSize: "16px"
              }}
            >
              Customize your MemoCare experience.
            </p>
          </div>

          <form onSubmit={saveSettings}>

            <div
              className="settings-field"
              style={{
                marginBottom: "25px"
              }}
            >
              <label
                style={{
                  display: "block",
                  marginBottom: "10px",
                  fontWeight: "bold",
                  color: darkMode
                    ? "#ffffff"
                    : "#263640"
                }}
              >
                <Icon name="user" size={17} /> Preferred language
              </label>

              <select
                value={language}
                onChange={(e) =>
                  setLanguage(
                    e.target.value
                  )
                }
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: "10px",
                  border:
                    "1px solid #ccd6dc",
                  fontSize: "16px",
                  boxSizing: "border-box"
                }}
              >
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

            <div
              className="settings-field"
              style={{
                marginBottom: "25px"
              }}
            >
              <label
                style={{
                  display: "block",
                  marginBottom: "10px",
                  fontWeight: "bold",
                  color: darkMode
                    ? "#ffffff"
                    : "#263640"
                }}
              >
                <Icon name="voice" size={17} /> Voice speed
              </label>

              <select
                value={voiceSpeed}
                onChange={(e) =>
                  setVoiceSpeed(
                    e.target.value
                  )
                }
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: "10px",
                  border:
                    "1px solid #ccd6dc",
                  fontSize: "16px",
                  boxSizing: "border-box"
                }}
              >
                <option value="Slow">
                  Slow
                </option>

                <option value="Normal">
                  Normal
                </option>

                <option value="Fast">
                  Fast
                </option>
              </select>
            </div>

            <div
              className="settings-toggle"
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems: "center",

                padding: "20px",

                borderRadius: "12px",

                background: darkMode
                  ? "#344650"
                  : "#f4f8f7",

                marginBottom: "20px"
              }}
            >
              <div>
                <h3
                  style={{
                    margin:
                      "0 0 5px 0",

                    color: darkMode
                      ? "#ffffff"
                      : "#263640"
                  }}
                >
                  <Icon name="settings" size={18} /> Dark mode
                </h3>

                <p
                  style={{
                    margin: "0",

                    color: darkMode
                      ? "#d6e0e5"
                      : "#65727d"
                  }}
                >
                  Use a darker interface.
                </p>
              </div>

              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) =>
                  setDarkMode(
                    e.target.checked
                  )
                }
                style={{
                  width: "22px",
                  height: "22px",
                  cursor: "pointer"
                }}
              />
            </div>

            <div
              className="settings-toggle"
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems: "center",

                padding: "20px",

                borderRadius: "12px",

                background: darkMode
                  ? "#344650"
                  : "#f4f8f7",

                marginBottom: "25px"
              }}
            >
              <div>
                <h3
                  style={{
                    margin:
                      "0 0 5px 0",

                    color: darkMode
                      ? "#ffffff"
                      : "#263640"
                  }}
                >
                  <Icon name="alert" size={18} /> Notifications
                </h3>

                <p
                  style={{
                    margin: "0",

                    color: darkMode
                      ? "#d6e0e5"
                      : "#65727d"
                  }}
                >
                  Receive important reminders.
                </p>
              </div>

              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) =>
                  setNotifications(
                    e.target.checked
                  )
                }
                style={{
                  width: "22px",
                  height: "22px",
                  cursor: "pointer"
                }}
              />
            </div>

            <div
              className="settings-safe-zone"
              style={{
                marginBottom: "25px",
                padding: "20px",
                borderRadius: "12px",
                background: darkMode ? "#344650" : "#f4f8f7"
              }}
            >
              <h3 className="settings-section-title" style={{ margin: "0 0 8px 0", color: darkMode ? "#ffffff" : "#263640" }}>
                <Icon name="location" size={19} /> Home location safe zone
              </h3>
              <p style={{ color: darkMode ? "#d6e0e5" : "#65727d", lineHeight: "1.5" }}>
                Your home location is the center of the safe zone. MemoCare alerts you and your caregiver when you move outside this boundary.
              </p>
              {googleMapsEmbedUrl && (
                <iframe
                  title="Google Maps safe-zone location"
                  src={googleMapsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  style={{
                    width: "100%",
                    height: "260px",
                    border: 0,
                    borderRadius: "10px",
                    marginBottom: "15px"
                  }}
                />
              )}
              <button
                className="premium-button settings-location-button"
                type="button"
                onClick={useCurrentLocation}
                style={{
                  border: "none",
                  borderRadius: "8px",
                  padding: "11px 14px",
                  background: "#24756f",
                  color: "white",
                  cursor: "pointer",
                  marginBottom: "15px"
                }}
              >
                Set Home Location From GPS
              </button>
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-block",
                    margin: "0 0 15px 10px",
                    color: "#24756f",
                    fontWeight: "bold"
                  }}
                >
                  See Home Location in Google Maps
                </a>
              )}
              <div style={{ display: "grid", gap: "10px" }}>
                <input
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={safeZoneLatitude}
                  onChange={(e) => setSafeZoneLatitude(e.target.value)}
                  style={{ padding: "12px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
                <input
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={safeZoneLongitude}
                  onChange={(e) => setSafeZoneLongitude(e.target.value)}
                  style={{ padding: "12px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
                <input
                  type="number"
                  min="50"
                  value={safeZoneRadius}
                  onChange={(e) => setSafeZoneRadius(e.target.value)}
                  placeholder="Radius in meters"
                  style={{ padding: "12px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
              </div>
            </div>

            {message && (
              <div
                style={{
                  padding: "15px",

                  borderRadius: "10px",

                  marginBottom: "20px",

                  background:
                    message.includes("successfully")
                      ? "#e8f7ef"
                      : "#fff3f3",

                  color:
                    message.includes("successfully")
                      ? "#24756f"
                      : "#c0392b"
                }}
              >
                {message}
              </div>
            )}

            <button
              className="premium-button settings-save-button"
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
                ? "Saving Settings..."
                : "Save Settings 💾"}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}

export default Settings;