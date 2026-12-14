import { API_BASE_URL } from "../config";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../Icon";

function getMemoryImageUrl(memory) {
  if (memory.image_url) return memory.image_url;
  if (memory.image_filename) {
    return `${API_BASE_URL}/uploads/memories/${memory.image_filename}`;
  }
  return "";
}

function CaregiverDashboard() {
  const navigate = useNavigate();

  // ==========================================
  // STATE
  // ==========================================

  const [caregiver, setCaregiver] = useState(null);

  const [patients, setPatients] = useState([]);

  const [alerts, setAlerts] = useState([]);

  const [loading, setLoading] = useState(true);

  const [lastAlertCount, setLastAlertCount] = useState(0);
  const [acknowledgedAlertKeys, setAcknowledgedAlertKeys] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("memoCareAcknowledgedAlerts") || "[]");
    } catch {
      return [];
    }
  });
  const seenAlertKeys = useRef(new Set());
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    if (!selectedImage) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedImage(null);
    };

    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = "";
    };
  }, [selectedImage]);

  const getAlertKey = (alert) => (
    `${alert.patient_id || "patient"}-${alert.alert_type || "alert"}-${alert.reminder_id || alert.medicine_id || alert.title || "item"}`
  );

  const playAlertSound = () => {
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.frequency.value = 740;
      gain.gain.setValueAtTime(0.18, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.7);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.7);
    } catch {
      // Browsers may block sounds until the caregiver interacts with the page.
    }
  };

  const acknowledgeAlert = (alert) => {
    const key = getAlertKey(alert);
    setAcknowledgedAlertKeys((current) => {
      const updated = [...new Set([...current, key])];
      localStorage.setItem("memoCareAcknowledgedAlerts", JSON.stringify(updated));
      return updated;
    });
  };

  // ==========================================
  // GET CAREGIVER ID
  // ==========================================

  const getCaregiverId = () => {
    return localStorage.getItem(
      "memoCareCaregiverId"
    );
  };

  // ==========================================
  // LOAD DASHBOARD
  // ==========================================

  const loadDashboard = async (showLoading = false) => {
    const caregiverId = getCaregiverId();

    if (!caregiverId) {
      console.error(
        "Caregiver ID not found in localStorage"
      );

      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/caregivers/${caregiverId}/dashboard`
      );

      const data = await response.json();

      console.log(
        "CARE GIVER DASHBOARD RESPONSE:",
        data
      );

      if (!response.ok) {
        console.error(
          "Dashboard error:",
          data
        );

        return;
      }

      setCaregiver(
        data.caregiver || null
      );

      setPatients(
        data.patients || []
      );

    } catch (error) {
      console.error(
        "Dashboard connection error:",
        error
      );
    }
  };

  // ==========================================
  // LOAD ALERTS
  // ==========================================

  const loadAlerts = async () => {
    const caregiverId = getCaregiverId();

    if (!caregiverId) {
      console.error(
        "Caregiver ID not found in localStorage"
      );

      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/caregivers/${caregiverId}/alerts`
      );

      const data = await response.json();

      // IMPORTANT DEBUG
      console.log(
        "CARE GIVER ALERT RESPONSE:",
        data
      );

      if (!response.ok) {
        console.error(
          "Alert error:",
          data
        );

        setAlerts([]);

        return;
      }

      const receivedAlerts =
        Array.isArray(data.alerts)
          ? data.alerts
          : [];

      receivedAlerts.forEach((alert) => {
        const key = getAlertKey(alert);
        if (!seenAlertKeys.current.has(key)) {
          seenAlertKeys.current.add(key);
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("MemoCare Caregiver Alert", {
              body: `${alert.patient_name || "Patient"}: ${alert.title || "Needs attention"}`
            });
          }
          playAlertSound();
        }
      });

      console.log(
        "NUMBER OF ALERTS:",
        receivedAlerts.length
      );

      // Show browser popup only when
      // a NEW alert appears
      if (
        receivedAlerts.length > lastAlertCount &&
        lastAlertCount >= 0
      ) {
        console.log(
          "NEW CAREGIVER ALERT RECEIVED"
        );
      }

      setAlerts(receivedAlerts);

      setLastAlertCount(
        receivedAlerts.length
      );

    } catch (error) {
      console.error(
        "Unable to load alerts:",
        error
      );
    }
  };

  // ==========================================
  // LOAD EVERYTHING
  // ==========================================

  const loadAllData = async (showLoading = true) => {
    const caregiverId =
      getCaregiverId();

    if (!caregiverId) {
      setLoading(false);

      alert(
        "Caregiver ID not found. Please login again."
      );

      navigate(
        "/caregiver-login"
      );

      return;
    }

    try {
      if (showLoading) {
        setLoading(true);
      }

      await Promise.all([
        loadDashboard(),
        loadAlerts()
      ]);

    } catch (error) {
      console.error(
        "Unable to load caregiver data:",
        error
      );

    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  // ==========================================
  // INITIAL LOAD + AUTO REFRESH
  // ==========================================

  useEffect(() => {
    const caregiverId =
      getCaregiverId();

    if (!caregiverId) {
      navigate(
        "/caregiver-login"
      );

      return;
    }

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    loadAllData();

    // Refresh alerts and patient reminders every 5 seconds
    const alertInterval =
      setInterval(() => {
        loadAlerts();
      }, 5000);

    const dashboardInterval =
      setInterval(() => {
        loadDashboard(false);
      }, 5000);

    return () => {
      clearInterval(
        alertInterval
      );

      clearInterval(
        dashboardInterval
      );
    };

  }, [navigate]);

  // ==========================================
  // ACCEPT PATIENT REQUEST
  // ==========================================

  const handleAccept =
    async (patientId) => {

      const caregiverId =
        getCaregiverId();

      if (!caregiverId) {
        alert(
          "Caregiver ID not found. Please login again."
        );

        navigate(
          "/caregiver-login"
        );

        return;
      }

      if (!patientId) {
        alert(
          "Patient ID not found."
        );

        return;
      }

      try {
        const response =
          await fetch(
            `${API_BASE_URL}/caregiver/${caregiverId}/request/${patientId}/accept`,
            {
              method: "POST"
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          alert(
            data.detail ||
            "Could not accept patient request"
          );

          return;
        }

        alert(
          "Patient request accepted successfully! ❤️"
        );

        await loadDashboard();

        await loadAlerts();

      } catch (error) {
        console.error(
          "Accept patient error:",
          error
        );

        alert(
          "Something went wrong while accepting the patient request."
        );
      }
    };

  // ==========================================
  // VIEW PATIENT
  // ==========================================

  const handleViewPatient =
    (patient) => {

      const caregiverId =
        getCaregiverId();

      if (!caregiverId) {
        alert(
          "Caregiver ID not found. Please login again."
        );

        navigate(
          "/caregiver-login"
        );

        return;
      }

      if (!patient?.patient_id) {
        alert(
          "Patient ID not found."
        );

        return;
      }

      navigate(
        `/caregiver/patient/${patient.patient_id}`
      );
    };

  // ==========================================
  // VIEW ALERTS
  // ==========================================

  const handleViewAlerts = () => {
    navigate(
      "/caregiver/alerts"
    );
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    const confirmLogout =
      window.confirm(
        "Are you sure you want to logout?"
      );

    if (!confirmLogout) {
      return;
    }

    localStorage.removeItem(
      "memoCareCaregiverId"
    );

    setCaregiver(null);

    setPatients([]);

    setAlerts([]);

    navigate(
      "/caregiver-login"
    );
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div
        className="caregiver-dashboard"
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontSize: "20px",
          color: "#24756f",
          fontFamily:
            "Arial, Helvetica, sans-serif",
          background:
            "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)"
        }}
      >
        Loading caregiver dashboard...
      </div>
    );
  }

  // ==========================================
  // PATIENT COUNTS
  // ==========================================

  const connectedPatients =
    patients.filter(
      (patient) =>
        patient.status === "connected"
    );

  const pendingPatients =
    patients.filter(
      (patient) =>
        patient.status === "pending"
    );

  const connectedPatientsCount =
    connectedPatients.length;

  const pendingRequestsCount =
    pendingPatients.length;

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",
        fontFamily:
          "Arial, Helvetica, sans-serif"
      }}
    >

      {/* HEADER */}

      <header
        className="caregiver-header"
        style={{
          background: "#ffffff",
          padding: "20px 40px",
          display: "flex",
          justifyContent:
            "space-between",
          alignItems:
            "center",
          borderBottom:
            "1px solid #e5e9e8",
          gap: "20px",
          flexWrap:
            "wrap",
          boxShadow:
            "0 2px 10px rgba(0,0,0,0.03)"
        }}
      >

        <div>

          <h2
            style={{
              margin: 0,
              color: "#24756f",
              fontSize: "24px"
            }}
          >
            <Icon name="caregiver" size={25} /> MemoCare Caregiver
          </h2>

          <p
            style={{
              margin:
                "5px 0 0",
              color: "#777",
              fontSize: "14px"
            }}
          >
            Patient monitoring dashboard
          </p>

        </div>


        {/* HEADER ACTIONS */}

        <div
          style={{
            display:
              "flex",
            gap:
              "12px",
            alignItems:
              "center",
            flexWrap:
              "wrap"
          }}
        >

          <button
            onClick={loadAllData}
            style={{
              border: "none",
              background: "#e7f5f2",
              color: "#24756f",
              padding: "12px 16px",
              borderRadius: "8px",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            ↻ Refresh
          </button>


          <button
            onClick={handleViewAlerts}
            style={{
              border: "none",

              background:
                alerts.length > 0
                  ? "#fff4e5"
                  : "#e7f5f2",

              color:
                alerts.length > 0
                  ? "#e67e22"
                  : "#24756f",

              padding:
                "12px 18px",

              borderRadius:
                "8px",

              cursor:
                "pointer",

              fontWeight:
                "bold"
            }}
          >

            🔔 Alerts

            {
              alerts.length > 0
                ? ` (${alerts.length})`
                : ""
            }

          </button>


          <button
            onClick={handleLogout}
            style={{
              border:
                "none",

              background:
                "#fff1f1",

              color:
                "#c0392b",

              padding:
                "12px 18px",

              borderRadius:
                "8px",

              cursor:
                "pointer",

              fontWeight:
                "bold"
            }}
          >
            Logout
          </button>

        </div>

      </header>


      {/* MAIN */}

      <main
        className="caregiver-main"
        style={{
          padding:
            "40px",

          maxWidth:
            "1200px",

          margin:
            "auto",

          boxSizing:
            "border-box"
        }}
      >

        {/* WELCOME */}

        <div
          className="caregiver-welcome"
          style={{
            marginBottom:
              "30px"
          }}
        >

          <h1
            style={{
              color:
                "#263640",

              marginBottom:
                "10px"
            }}
          >

            Hello,{" "}

            {
              caregiver?.full_name ||
              "Caregiver"
            }

            👋

          </h1>


          <p
            style={{
              color:
                "#6b7a82",

              margin:
                0,

              fontSize:
                "16px"
            }}
          >
            Monitor medicines, memories,
            daily routines and alerts for
            your connected patients.
          </p>

        </div>


        {/* ==================================== */}
        {/* ALERT WARNING - ALWAYS VISIBLE */}
        {/* ==================================== */}

        <div
          className={`caregiver-alert-banner${alerts.length > 0 ? " has-alerts" : ""}`}
          style={{
            background:
              alerts.length > 0
                ? "#fff4e5"
                : "#f1faf8",

            border:
              alerts.length > 0
                ? "1px solid #f5c27d"
                : "1px solid #b9ddd7",

            padding:
              "20px",

            borderRadius:
              "15px",

            marginBottom:
              "30px"
          }}
        >

          <h3
            style={{
              marginTop:
                0,

              color:
                alerts.length > 0
                  ? "#d35400"
                  : "#24756f"
            }}
          >

            {
              alerts.length > 0
                ? "⚠️ Patient Alerts"
                : "🔔 No Active Alerts"
            }

          </h3>


          <p
            style={{
              color:
                alerts.length > 0
                  ? "#7a4b00"
                  : "#4d6664",

              marginBottom:
                alerts.length > 0
                  ? "15px"
                  : "0"
            }}
          >

            {
              alerts.length > 0
                ? `${alerts.length} patient alert${
                    alerts.length > 1
                      ? "s"
                      : ""
                  } require attention.`
                : "No active medicine, meal, or personalized reminder alerts right now."
            }

          </p>


          {
            alerts.length > 0 && (

              <button
                onClick={
                  handleViewAlerts
                }
                style={{
                  border:
                    "none",

                  background:
                    "#e67e22",

                  color:
                    "#ffffff",

                  padding:
                    "10px 16px",

                  borderRadius:
                    "8px",

                  cursor:
                    "pointer",

                  fontWeight:
                    "bold"
                }}
              >
                View Alerts →
              </button>

            )
          }

        </div>


        {/* SUMMARY CARDS */}

        <div
          className="caregiver-stats-grid"
          style={{
            display:
              "grid",

            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",

            gap:
              "20px",

            marginBottom:
              "40px"
          }}
        >

          {/* TOTAL */}

          <div
            className="caregiver-stat-card"
            style={{
              background:
                "#ffffff",

              padding:
                "25px",

              borderRadius:
                "16px",

              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div
              style={{
                fontSize:
                  "30px"
              }}
            >
              👥
            </div>

            <p
              style={{
                color:
                  "#777"
              }}
            >
              Total Patients
            </p>

            <h2
              style={{
                color:
                  "#263640"
              }}
            >
              {patients.length}
            </h2>

          </div>


          {/* CONNECTED */}

          <div
            className="caregiver-stat-card"
            style={{
              background:
                "#ffffff",

              padding:
                "25px",

              borderRadius:
                "16px",

              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div
              style={{
                fontSize:
                  "30px"
              }}
            >
              ❤️
            </div>

            <p
              style={{
                color:
                  "#777"
              }}
            >
              Connected Patients
            </p>

            <h2
              style={{
                color:
                  "#24756f"
              }}
            >
              {connectedPatientsCount}
            </h2>

          </div>


          {/* PENDING */}

          <div
            className="caregiver-stat-card"
            style={{
              background:
                "#ffffff",

              padding:
                "25px",

              borderRadius:
                "16px",

              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div
              style={{
                fontSize:
                  "30px"
              }}
            >
              ⏳
            </div>

            <p
              style={{
                color:
                  "#777"
              }}
            >
              Pending Requests
            </p>

            <h2
              style={{
                color:
                  "#e67e22"
              }}
            >
              {pendingRequestsCount}
            </h2>

          </div>


          {/* ALERTS */}

          <div
            className={`caregiver-stat-card${alerts.length > 0 ? " has-alerts" : ""}`}
            style={{
              background:
                alerts.length > 0
                  ? "#fffaf3"
                  : "#ffffff",

              padding:
                "25px",

              borderRadius:
                "16px",

              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div
              style={{
                fontSize:
                  "30px"
              }}
            >
              🔔
            </div>

            <p
              style={{
                color:
                  "#777"
              }}
            >
              Active Alerts
            </p>

            <h2
              style={{
                color:
                  alerts.length > 0
                    ? "#e67e22"
                    : "#24756f"
              }}
            >
              {alerts.length}
            </h2>

          </div>

        </div>


        {/* PATIENTS */}

        <h2
          className="caregiver-section-title"
          style={{
            color:
              "#263640",

            marginBottom:
              "20px"
          }}
        >
          👤 Patients
        </h2>

        {alerts.filter((alert) => !acknowledgedAlertKeys.includes(getAlertKey(alert))).length > 0 && (
          <section
            className="caregiver-live-alerts"
            style={{
              background: "#fffaf3",
              border: "1px solid #f5c27d",
              borderRadius: "16px",
              padding: "22px",
              marginBottom: "24px"
            }}
          >
            <h3 style={{ marginTop: 0, color: "#d35400" }}>
              🔔 Live Patient Alerts
            </h3>
            <div style={{ display: "grid", gap: "10px" }}>
              {alerts.filter((alert) => !acknowledgedAlertKeys.includes(getAlertKey(alert))).map((alert, index) => (
                <div
                  key={`${alert.patient_id}-${alert.reminder_id || alert.medicine_id || index}`}
                  style={{
                    background: "#ffffff",
                    borderRadius: "10px",
                    padding: "12px 14px",
                    color: "#58666e"
                  }}
                >
                  <strong style={{ color: "#263640" }}>
                    {alert.alert_type === "medicine" ? "💊" : alert.alert_type === "meal" ? "🍽️" : "🔔"}{" "}
                    {alert.patient_name || "Patient"}
                  </strong>
                  <span>{` - ${alert.title || "Reminder needs attention"}`}</span>
                  <span>{` at ${alert.schedule_time || "scheduled time"}`}</span>
                  <button
                    type="button"
                    onClick={() => acknowledgeAlert(alert)}
                    style={{
                      marginLeft: "12px",
                      border: "none",
                      borderRadius: "7px",
                      padding: "6px 10px",
                      background: "#24756f",
                      color: "white",
                      cursor: "pointer"
                    }}
                  >
                    Acknowledge
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}


        {
          patients.length === 0 ? (

            <div
              className="caregiver-empty"
              style={{
                background:
                  "#ffffff",

                padding:
                  "45px",

                borderRadius:
                  "16px",

                textAlign:
                  "center",

                color:
                  "#777",

                boxShadow:
                  "0 5px 15px rgba(0,0,0,0.04)"
              }}
            >

              <div
                style={{
                  fontSize:
                    "50px",

                  marginBottom:
                    "15px"
                }}
              >
                👥
              </div>

              <h3
                style={{
                  color:
                    "#263640"
                }}
              >
                No patient requests yet
              </h3>

              <p>
                Patients who register using
                your caregiver phone number
                will appear here.
              </p>

            </div>

          ) : (

            <div
              className="caregiver-patient-grid"
              style={{
                display:
                  "grid",

                gridTemplateColumns:
                  "repeat(auto-fit, minmax(280px, 1fr))",

                gap:
                  "20px"
              }}
            >

              {
                patients.map(
                  (patient, index) => (

                    <div
                      className={`caregiver-patient-card${patient.status === "pending" ? " is-pending" : " is-connected"}`}
                      key={
                        patient.patient_id ||
                        patient._id ||
                        index
                      }

                      style={{
                        background:
                          "#ffffff",

                        padding:
                          "25px",

                        borderRadius:
                          "16px",

                        boxShadow:
                          "0 5px 15px rgba(0,0,0,0.05)",

                        border:

                          patient.status ===
                          "pending"

                            ? "1px solid #f5d6a7"

                            : "1px solid #e4eeee"
                      }}
                    >

                      <div
                        style={{
                          fontSize:
                            "45px"
                        }}
                      >
                        👤
                      </div>


                      <h3
                        style={{
                          color:
                            "#263640",

                          marginBottom:
                            "10px"
                        }}
                      >
                        {
                          patient.full_name ||
                          "Patient"
                        }
                      </h3>


                      {
                        patient.preferred_name && (

                          <p
                            style={{
                              color:
                                "#24756f",

                              fontWeight:
                                "bold"
                            }}
                          >
                            Also known as:{" "}

                            {
                              patient.preferred_name
                            }
                          </p>

                        )
                      }


                      <p
                        style={{
                          color:
                            "#58666e"
                        }}
                      >
                        📞{" "}

                        {
                          patient.phone ||
                          "Not specified"
                        }
                      </p>


                      <p
                        style={{
                          color:
                            "#58666e"
                        }}
                      >
                        🎂 Age:{" "}

                        {
                          patient.age ||
                          "Not specified"
                        }
                      </p>


                      <p>

                        Status:{" "}

                        <strong
                          style={{
                            color:

                              patient.status ===
                              "connected"

                                ? "#24756f"

                                : "#e67e22"
                          }}
                        >

                          {
                            patient.status ===
                            "connected"

                              ? "❤️ Connected"

                              : "⏳ Pending"
                          }

                        </strong>

                      </p>


                      {
                        patient.status ===
                        "pending" ? (

                          <button

                            onClick={() =>
                              handleAccept(
                                patient.patient_id
                              )
                            }

                            style={{
                              width:
                                "100%",

                              marginTop:
                                "18px",

                              padding:
                                "13px",

                              border:
                                "none",

                              borderRadius:
                                "9px",

                              background:
                                "#24756f",

                              color:
                                "#ffffff",

                              fontWeight:
                                "bold",

                              cursor:
                                "pointer"
                            }}

                          >
                            ✓ Accept Patient Request
                          </button>

                        ) : (

                          <div
                            style={{
                              marginTop:
                                "18px",

                              display:
                                "flex",

                              flexDirection:
                                "column",

                              gap:
                                "10px"
                            }}
                          >

                            <button

                              onClick={() =>
                                handleViewPatient(
                                  patient
                                )
                              }

                              style={{
                                width:
                                  "100%",

                                padding:
                                  "13px",

                                border:
                                  "none",

                                borderRadius:
                                  "9px",

                                background:
                                  "#24756f",

                                color:
                                  "#ffffff",

                                fontWeight:
                                  "bold",

                                cursor:
                                  "pointer"
                              }}

                            >
                              View Patient Details →
                            </button>


                            <div
                              style={{
                                background:
                                  "#f1faf8",

                                padding:
                                  "12px",

                                borderRadius:
                                  "9px",

                                fontSize:
                                  "13px",

                                color:
                                  "#4d6664",

                                lineHeight:
                                  "1.5"
                              }}
                            >

                              {patient.safe_zone?.latitude && patient.safe_zone?.longitude ? (
                                <div
                                  style={{
                                    background: "#eef5ff",
                                    padding: "12px",
                                    borderRadius: "9px",
                                    marginBottom: "12px",
                                    color: "#245b86",
                                    lineHeight: "1.5"
                                  }}
                                >
                                  <strong>🏠 Home Safe Zone</strong><br />
                                  Radius: {patient.safe_zone.radius_meters || 500} meters<br />
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${patient.safe_zone.latitude},${patient.safe_zone.longitude}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ color: "#245b86", fontWeight: "bold" }}
                                  >
                                    See Home Location in Google Maps
                                  </a>
                                </div>
                              ) : (
                                <div
                                  style={{
                                    background: "#fff8e8",
                                    padding: "12px",
                                    borderRadius: "9px",
                                    marginBottom: "12px",
                                    color: "#80652a"
                                  }}
                                >
                                  🏠 Home safe zone has not been configured yet.
                                </div>
                              )}

                              💊 Medicines: {patient.medicines?.length ?? patient.medicine_count ?? 0}<br />

                              🍽️ Meals: {patient.meals?.length ?? 0}<br />

                              🔔 Personalized reminders: {patient.reminders?.length ?? 0}<br />

                              🧠 Memories: {patient.memories?.length ?? patient.memory_count ?? 0}<br />

                              {patient.memories?.length > 0 && (
                                <div
                                  style={{
                                    marginTop: "12px",
                                    paddingTop: "12px",
                                    borderTop: "1px solid #dcebe8"
                                  }}
                                >
                                  <strong>Memory photos:</strong>
                                  <div
                                    style={{
                                      display: "grid",
                                      gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))",
                                      gap: "8px",
                                      marginTop: "8px"
                                    }}
                                  >
                                    {patient.memories.slice(0, 6).map((memory, memoryIndex) => {
                                      const imageUrl = getMemoryImageUrl(memory);
                                      if (!imageUrl) return null;

                                      return (
                                        <button
                                          type="button"
                                          key={memory._id || memoryIndex}
                                          onClick={() => setSelectedImage({
                                            url: imageUrl,
                                            title: memory.title || "Memory photo"
                                          })}
                                          style={{
                                            border: "none",
                                            padding: 0,
                                            background: "transparent",
                                            cursor: "zoom-in"
                                          }}
                                          aria-label={`View ${memory.title || "memory"} photo`}
                                        >
                                          <img
                                            src={imageUrl}
                                            alt={memory.title || "Memory"}
                                            onError={(event) => {
                                              event.currentTarget.parentElement.style.display = "none";
                                            }}
                                            style={{
                                              width: "100%",
                                              height: "72px",
                                              objectFit: "cover",
                                              borderRadius: "8px",
                                              display: "block"
                                            }}
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {patient.reminders?.length > 0 && (
                                <>
                                  <strong>Upcoming reminders:</strong><br />
                                  {patient.reminders.slice(0, 3).map((reminder, reminderIndex) => (
                                    <span key={reminder._id || reminder.legacy_id || reminderIndex}>
                                      🔔 {reminder.title || "Personalized reminder"} at {reminder.time || "scheduled time"}<br />
                                    </span>
                                  ))}
                                </>
                              )}

                              📅 Daily Routine<br />

                              📍 Important Places

                            </div>

                          </div>

                        )
                      }

                    </div>

                  )
                )
              }

            </div>

          )
        }

      </main>

      {selectedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedImage.title} image preview`}
          onClick={() => setSelectedImage(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "28px",
            background: "rgba(12, 22, 30, 0.86)"
          }}
        >
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setSelectedImage(null)}
            style={{
              position: "fixed",
              top: "20px",
              right: "24px",
              width: "44px",
              height: "44px",
              border: "none",
              borderRadius: "50%",
              background: "#ffffff",
              color: "#203040",
              fontSize: "28px",
              lineHeight: 1,
              cursor: "pointer"
            }}
          >
            &times;
          </button>
          <img
            src={selectedImage.url}
            alt={selectedImage.title}
            onClick={(event) => event.stopPropagation()}
            style={{
              maxWidth: "calc(100vw - 56px)",
              maxHeight: "calc(100vh - 56px)",
              objectFit: "contain",
              borderRadius: "10px",
              boxShadow: "0 18px 60px rgba(0,0,0,0.45)"
            }}
          />
        </div>
      )}

    </div>
  );
}

export default CaregiverDashboard;