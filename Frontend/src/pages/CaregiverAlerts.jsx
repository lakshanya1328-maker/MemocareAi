import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

function CaregiverAlerts() {
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acknowledgedAlertKeys, setAcknowledgedAlertKeys] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("memoCareAcknowledgedAlerts") || "[]");
    } catch {
      return [];
    }
  });
  const seenAlertKeys = useRef(new Set());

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
      // Browser audio may require an earlier caregiver interaction.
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
  // LOAD ALERTS
  // ==========================================

  const loadAlerts = async () => {
    const caregiverId = getCaregiverId();

    if (!caregiverId) {
      navigate("/caregiver-login");
      return;
    }

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/caregivers/${caregiverId}/alerts`
      );

      const data = await response.json();

      console.log(
        "CAREGIVER ALERTS RESPONSE:",
        data
      );

      if (!response.ok) {
        console.error(
          "Unable to load alerts:",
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

      setAlerts(receivedAlerts);

    } catch (error) {
      console.error(
        "Alert connection error:",
        error
      );

      setAlerts([]);

    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // INITIAL LOAD + AUTO REFRESH
  // ==========================================

  useEffect(() => {
    const caregiverId = getCaregiverId();

    if (!caregiverId) {
      navigate("/caregiver-login");
      return;
    }

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    loadAlerts();

    // Check alerts every 5 seconds
    // so caregiver gets alert almost immediately
    const interval = setInterval(() => {
      loadAlerts();
    }, 5000);

    return () => {
      clearInterval(interval);
    };

  }, [navigate]);

  const visibleAlerts = alerts.filter(
    (alert) => !acknowledgedAlertKeys.includes(getAlertKey(alert))
  );

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#f4f8f7",
          fontFamily:
            "Arial, Helvetica, sans-serif",
          color: "#24756f",
          fontSize: "20px"
        }}
      >
        Loading patient alerts...
      </div>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f4f8f7",
        padding: "40px",
        fontFamily:
          "Arial, Helvetica, sans-serif",
        boxSizing: "border-box"
      }}
    >

      {/* TOP BUTTONS */}

      <div
        style={{
          display: "flex",
          justifyContent:
            "space-between",
          alignItems: "center",
          gap: "15px",
          flexWrap: "wrap"
        }}
      >

        <button
          onClick={() =>
            navigate(
              "/caregiver-dashboard"
            )
          }
          style={{
            border: "none",
            background: "#e7f5f2",
            color: "#24756f",
            padding: "12px 18px",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          ← Back to Dashboard
        </button>


        <button
          onClick={loadAlerts}
          style={{
            border: "none",
            background: "#ffffff",
            color: "#24756f",
            padding: "12px 18px",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: "bold",
            boxShadow:
              "0 3px 10px rgba(0,0,0,0.05)"
          }}
        >
          ↻ Refresh Alerts
        </button>

      </div>


      {/* HEADER */}

      <div
        style={{
          marginTop: "30px",
          background: "white",
          padding: "30px",
          borderRadius: "16px",
          boxShadow:
            "0 5px 15px rgba(0,0,0,0.04)"
        }}
      >

        <h1
          style={{
            color:
              visibleAlerts.length > 0
                ? "#e67e22"
                : "#24756f",
            marginTop: 0
          }}
        >
          {
            visibleAlerts.length > 0
              ? "🔔 Active Patient Alerts"
              : "✅ Everything is Okay"
          }
        </h1>


        <p
          style={{
            color: "#6b7a82",
            marginBottom: 0,
            lineHeight: "1.6"
          }}
        >
          {
            visibleAlerts.length > 0
              ? `${visibleAlerts.length} reminder${
                  visibleAlerts.length > 1
                    ? "s"
                    : ""
                } require attention from the patient.`
              : "All medicine, meal, and personalized reminders are up to date."
          }
        </p>

      </div>


      {/* NO ALERTS */}

      {
        visibleAlerts.length === 0 ? (

          <div
            style={{
              marginTop: "30px",
              background: "#ffffff",
              padding: "50px",
              borderRadius: "16px",
              textAlign: "center",
              boxShadow:
                "0 5px 15px rgba(0,0,0,0.04)"
            }}
          >

            <div
              style={{
                fontSize: "60px",
                marginBottom: "15px"
              }}
            >
              ✅
            </div>


            <h2
              style={{
                color: "#24756f"
              }}
            >
              Everything is okay!
            </h2>


            <p
              style={{
                color: "#6b7a82"
              }}
            >
              All medicine reminders
              have been marked as completed.
            </p>

          </div>

        ) : (

          /* ALERT LIST */

          <div
            style={{
              marginTop: "30px",
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "20px"
            }}
          >

            {
              alerts
                .filter((alert) => !acknowledgedAlertKeys.includes(getAlertKey(alert)))
                .map(
                (alert, index) => (

                  <div
                    key={
                      alert.medicine_id ||
                      alert.alert_id ||
                      index
                    }
                    style={{
                      background:
                        "#ffffff",
                      padding:
                        "25px",
                      borderRadius:
                        "16px",
                      border:
                        "1px solid #f5c27d",
                      boxShadow:
                        "0 5px 15px rgba(0,0,0,0.05)"
                    }}
                  >

                    <div
                      style={{
                        fontSize:
                          "38px",
                        marginBottom:
                          "10px"
                      }}
                    >
                        {alert.alert_type === "safe_zone"
                          ? "📍🚨"
                          : alert.alert_type === "meal"
                          ? "🍽️🔔"
                          : alert.alert_type === "reminder"
                          ? "🔔"
                          : "💊🔔"}
                    </div>


                    {/* PATIENT */}

                    <p
                      style={{
                        color:
                          "#777",
                        marginBottom:
                          "5px",
                        fontSize:
                          "14px"
                      }}
                    >
                      Patient
                    </p>


                    <h3
                      style={{
                        color:
                          "#263640",
                        marginTop:
                          0
                      }}
                    >
                      {
                        alert.patient_name ||
                        "Patient"
                      }
                    </h3>


                    <hr
                      style={{
                        border:
                          "none",
                        borderTop:
                          "1px solid #eeeeee",
                        margin:
                          "18px 0"
                      }}
                    />


                    {/* ALERT DETAILS */}

                    <p
                      style={{
                        margin:
                          "10px 0",
                        color:
                          "#58666e"
                      }}
                    >
                      <strong>
                        {alert.alert_type === "safe_zone"
                          ? "📍 Safe Zone:"
                          : alert.alert_type === "meal"
                          ? "🍽️ Meal:"
                          : alert.alert_type === "reminder"
                          ? "🔔 Reminder:"
                          : "💊 Medicine:"}
                      </strong>

                      {" "}

                      {
                        alert.medicine_name ||
                        alert.title ||
                        "Not specified"
                      }
                    </p>


                    {alert.dosage && <p
                      style={{
                        margin:
                          "10px 0",
                        color:
                          "#58666e"
                      }}
                    >
                      <strong>
                        💉 Dosage:
                      </strong>

                      {" "}

                      {
                        alert.dosage ||
                        "Not specified"
                      }
                    </p>}


                    <p
                      style={{
                        margin:
                          "10px 0",
                        color:
                          "#58666e",
                        fontWeight:
                          "bold"
                      }}
                    >
                      ⏰ Scheduled Time:

                      {" "}

                      {
                        alert.schedule_time ||
                        "Not specified"
                      }
                    </p>


                    {/* STATUS */}

                    <div
                      style={{
                        marginTop:
                          "18px",
                        background:
                          "#fff4e5",
                        padding:
                          "15px",
                        borderRadius:
                          "10px",
                        color:
                          "#d35400",
                        lineHeight:
                          "1.6",
                        fontWeight:
                          "bold"
                      }}
                    >
                      🔔 Waiting for the patient to complete this {alert.alert_type || "reminder"}.
                    </div>


                    {
                      alert.instructions && (

                        <div
                          style={{
                            marginTop:
                              "15px",
                            background:
                              "#f7faf9",
                            padding:
                              "12px",
                            borderRadius:
                              "8px",
                            color:
                              "#58666e",
                            fontSize:
                              "14px",
                            lineHeight:
                              "1.5"
                          }}
                        >
                          <strong>
                            Instructions:
                          </strong>

                          <br />

                          {
                            alert.instructions
                          }

                        </div>

                      )
                    }


                    {/* IMPORTANT MESSAGE */}

                    <div
                      style={{
                        marginTop:
                          "22px",
                        padding:
                          "13px",
                        borderRadius:
                          "9px",
                        background:
                          "#f1faf8",
                        color:
                          "#24756f",
                        fontSize:
                          "14px",
                        lineHeight:
                          "1.5",
                        textAlign:
                          "center"
                      }}
                    >
                      ⏳ This alert will
                      automatically update when
                      the patient marks the
                      medicine as done.
                    </div>

                    <button
                      type="button"
                      onClick={() => acknowledgeAlert(alert)}
                      style={{
                        marginTop: "15px",
                        width: "100%",
                        border: "none",
                        borderRadius: "9px",
                        padding: "12px",
                        background: "#24756f",
                        color: "white",
                        cursor: "pointer",
                        fontWeight: "bold"
                      }}
                    >
                      Acknowledge Alert
                    </button>

                  </div>

                )
              )
            }

          </div>

        )
      }

    </div>
  );
}

export default CaregiverAlerts;