import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function Dashboard() {
  const navigate = useNavigate();

  const [patient, setPatient] = useState(null);
  const [dashboardData, setDashboardData] = useState({
    medicines: [],
    meals: [],
    reminders: [],
    alerts: []
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const safeZoneAlertShown = useRef(false);
  const [safeZoneLatitude, setSafeZoneLatitude] = useState("");
  const [safeZoneLongitude, setSafeZoneLongitude] = useState("");
  const [safeZoneRadius, setSafeZoneRadius] = useState("500");
  const [safeZoneMessage, setSafeZoneMessage] = useState("");
  const alarmAudioContext = useRef(null);

  // ==================================================
  // REMINDER STATES
  // ==================================================

  const [reminders, setReminders] = useState([]);
  const [activeReminder, setActiveReminder] = useState(null);
  const [showReminderPopup, setShowReminderPopup] = useState(false);
  const [reminderForm, setReminderForm] = useState({
    title: "",
    description: "",
    time: ""
  });

  const normalizeReminderTime = (time) => {
    const match = String(time || "").match(/^(\d{1,2})[.:](\d{2})$/);
    return match
      ? `${String(Number(match[1])).padStart(2, "0")}:${match[2]}`
      : time;
  };

  const unlockAlarmSound = () => {
    if (!(window.AudioContext || window.webkitAudioContext)) return;
    if (!alarmAudioContext.current) {
      alarmAudioContext.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (alarmAudioContext.current.state === "suspended") {
      alarmAudioContext.current.resume();
    }
  };

  const playReminderAlarm = () => {
    try {
      unlockAlarmSound();
      const audioContext = alarmAudioContext.current;
      if (!audioContext) return;
      const startTime = audioContext.currentTime;
      [0, 0.28, 0.56].forEach((offset) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, startTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.32, startTime + offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + offset + 0.22);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(startTime + offset);
        oscillator.stop(startTime + offset + 0.24);
      });
    } catch (error) {
      console.error("Unable to play reminder alarm:", error);
    }
  };

  const syncReminders = (updatedReminders) => {
    const patientId = localStorage.getItem("memoCarePatientId");
    localStorage.setItem("memoCareReminders", JSON.stringify(updatedReminders));
    if (!patientId) return;
    fetch(`${API_BASE_URL}/patients/${patientId}/reminders/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedReminders)
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Reminder sync failed (${response.status}).`);
        }
      })
      .catch((error) => console.error("Unable to sync reminders:", error));
  };

  // ==================================================
  // LOAD PATIENT DATA
  // ==================================================

  useEffect(() => {
    const patientId = localStorage.getItem("memoCarePatientId");

    if (!patientId) {
      navigate("/login/patient");
      return;
    }

    const loadPatient = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        const response = await fetch(
          `${API_BASE_URL}/patients/${patientId}/dashboard`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || "Unable to load patient profile"
          );
        }

        if (data.status === "success") {
          setPatient(data.patient);
          setSafeZoneLatitude(data.patient.safe_zone?.latitude ?? "");
          setSafeZoneLongitude(data.patient.safe_zone?.longitude ?? "");
          setSafeZoneRadius(data.patient.safe_zone?.radius_meters ?? "500");
          setDashboardData(data);
          if (Array.isArray(data.reminders) && data.reminders.length > 0) {
            setReminders(data.reminders.map((reminder) => ({
              ...reminder,
              id: reminder._id || reminder.id || reminder.legacy_id,
              title: reminder.title || reminder.name || "Personalized reminder",
              description: reminder.description || reminder.instructions || "Please complete this reminder.",
              time: normalizeReminderTime(reminder.time || reminder.schedule_time),
              medicineId: reminder.medicine_id || reminder.medicineId,
              completed: reminder.completed || reminder.status === "completed"
            })));
          }
        } else {
          throw new Error(
            "Patient profile could not be loaded"
          );
        }
      } catch (error) {
        console.error("Error loading patient:", error);

        setErrorMessage(
          error.message ||
            "Could not load patient profile."
        );
      } finally {
        setLoading(false);
      }
    };

    loadPatient();
  }, [navigate]);

  // ==================================================
  // LOAD REMINDERS
  // ==================================================

  useEffect(() => {
    const patientId = localStorage.getItem("memoCarePatientId");
    const savedReminders = localStorage.getItem(
      "memoCareReminders"
    );
    let remindersToSync = [];

    if (savedReminders) {
      try {
        remindersToSync = JSON.parse(savedReminders).map((reminder) => ({
          ...reminder,
          time: normalizeReminderTime(reminder.time)
        }));
        setReminders(remindersToSync);
      } catch (error) {
        console.error(
          "Reminder loading error:",
          error
        );
      }
    } else {
      const defaultReminders = [
        {
          id: 1,
          title: "Take Medicine",
          description:
            "Please take your prescribed medicine.",
          time: "09:38",
          completed: false,
          alerted: false
        }
      ];

      setReminders(defaultReminders);
      remindersToSync = defaultReminders;

      localStorage.setItem(
        "memoCareReminders",
        JSON.stringify(defaultReminders)
      );
    }

    if (patientId && remindersToSync.length > 0) {
      fetch(`${API_BASE_URL}/patients/${patientId}/reminders/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(remindersToSync)
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Reminder sync failed (${response.status}).`);
          }
        })
        .catch((error) => {
          console.error("Unable to sync personalized reminders:", error);
        });
    }
  }, []);

  const saveSafeZone = async () => {
    const patientId = localStorage.getItem("memoCarePatientId");
    if (!patientId || !safeZoneLatitude || !safeZoneLongitude) {
      setSafeZoneMessage("Set a location before saving the safe zone.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/settings/${patientId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "English",
          dark_mode: false,
          voice_speed: "Normal",
          notifications: true,
          safe_zone_latitude: Number(safeZoneLatitude),
          safe_zone_longitude: Number(safeZoneLongitude),
          safe_zone_radius_meters: Number(safeZoneRadius) || 500
        })
      });
      if (!response.ok) throw new Error("Unable to save the safe zone.");
      setPatient((current) => ({
        ...current,
        safe_zone: {
          latitude: Number(safeZoneLatitude),
          longitude: Number(safeZoneLongitude),
          radius_meters: Number(safeZoneRadius) || 500
        }
      }));
      setSafeZoneMessage("Safe zone saved. GPS monitoring is active on this dashboard.");
    } catch (error) {
      setSafeZoneMessage(error.message);
    }
  };

  const useCurrentLocationForSafeZone = () => {
    if (!("geolocation" in navigator)) {
      setSafeZoneMessage("GPS is not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setSafeZoneLatitude(position.coords.latitude.toFixed(6));
        setSafeZoneLongitude(position.coords.longitude.toFixed(6));
        setSafeZoneMessage("Current location selected. Save the safe zone to activate it.");
      },
      () => setSafeZoneMessage("Allow location access to use GPS safe-zone monitoring."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ==================================================
  // MONITOR PERSONALIZED SAFE ZONE
  // ==================================================

  useEffect(() => {
    const patientId = localStorage.getItem("memoCarePatientId");
    if (!patientId || !("geolocation" in navigator)) return undefined;

    let watchId;
    let cancelled = false;

    const startLocationWatch = async () => {
      try {
        const settingsResponse = await fetch(
          `${API_BASE_URL}/settings/${patientId}`
        );
        if (!settingsResponse.ok) {
          throw new Error(`Unable to load safe-zone settings (${settingsResponse.status}).`);
        }
        const settingsData = await settingsResponse.json();
        const settings = settingsData.settings || {};
        if (cancelled || !settings.safe_zone_latitude || !settings.safe_zone_longitude) return;

        watchId = navigator.geolocation.watchPosition(
          async (position) => {
            try {
              const response = await fetch(
                `${API_BASE_URL}/patients/${patientId}/location`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy_meters: position.coords.accuracy
                  })
                }
              );
              if (!response.ok) {
                throw new Error(`Unable to update safe-zone location (${response.status}).`);
              }
              const data = await response.json();
              if (data.outside_safe_zone) {
                setDashboardData((current) => ({
                  ...current,
                  alerts: [
                    ...(current.alerts || []).filter((alert) => alert.alert_type !== "safe_zone"),
                    data.alert
                  ]
                }));
                if (!safeZoneAlertShown.current && "Notification" in window && Notification.permission === "granted") {
                  new Notification("MemoCare Safe-Zone Alert", {
                    body: "You have moved outside your personalized safe zone."
                  });
                  safeZoneAlertShown.current = true;
                }
              } else {
                safeZoneAlertShown.current = false;
                setDashboardData((current) => ({
                  ...current,
                  alerts: (current.alerts || []).filter((alert) => alert.alert_type !== "safe_zone")
                }));
              }
            } catch (error) {
              console.error("Unable to update safe-zone location:", error);
            }
          },
          (error) => console.error("Location permission error:", error),
          { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 }
        );
      } catch (error) {
        console.error("Unable to load safe-zone settings:", error);
      }
    };

    startLocationWatch();
    return () => {
      cancelled = true;
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  // ==================================================
  // REQUEST NOTIFICATION PERMISSION
  // ==================================================

  useEffect(() => {
    const unlock = () => unlockAlarmSound();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // ==================================================
  // REQUEST NOTIFICATION PERMISSION
  // ==================================================

  useEffect(() => {
    if (
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission();
    }
  }, []);

  // ==================================================
  // CHECK REMINDER TIME
  // ==================================================

  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();

      const currentHours = String(
        now.getHours()
      ).padStart(2, "0");

      const currentMinutes = String(
        now.getMinutes()
      ).padStart(2, "0");

      const currentTime =
        `${currentHours}:${currentMinutes}`;

      setReminders((previousReminders) => {
        let hasChanges = false;

        const updatedReminders =
          previousReminders.map((reminder) => {
            if (
              reminder.time === currentTime &&
              !reminder.completed &&
              !reminder.alerted
            ) {
              hasChanges = true;

              setActiveReminder(reminder);
              setShowReminderPopup(true);
              playReminderAlarm();

              if (
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                new Notification(
                  "MemoCare Reminder",
                  {
                    body: `${reminder.title} - ${reminder.description}`
                  }
                );
              }

              return {
                ...reminder,
                alerted: true
              };
            }

            return reminder;
          });

        if (hasChanges) {
          syncReminders(updatedReminders);
        }

        return updatedReminders;
      });
    };

    checkReminders();

    const interval = setInterval(
      checkReminders,
      10000
    );

    return () => clearInterval(interval);
  }, []);

  // ==================================================
  // MARK REMINDER AS DONE
  // ==================================================

  const markReminderAsDone = async (reminderId) => {
    const reminder = reminders.find((item) => item.id === reminderId);
    const updatedReminders = reminders.map(
      (reminder) =>
        reminder.id === reminderId
          ? {
              ...reminder,
              completed: true
            }
          : reminder
    );

    setReminders(updatedReminders);

    syncReminders(updatedReminders);

    if (reminder?.medicineId) {
      try {
        const response = await fetch(`${API_BASE_URL}/medicines/${reminder.medicineId}/status`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "taken" })
        });
        if (!response.ok) {
          throw new Error(`Unable to update medicine status (${response.status}).`);
        }
      } catch (error) {
        console.error("Unable to update medicine status:", error);
      }
    }

    setShowReminderPopup(false);
    setActiveReminder(null);

    alert("Reminder marked as completed! ✅");
  };

  const addPersonalizedReminder = (event) => {
    event.preventDefault();
    if (!reminderForm.title.trim() || !reminderForm.time) {
      setErrorMessage("Add a reminder title and time first.");
      return;
    }

    const updatedReminders = [
      ...reminders,
      {
        id: `personalized-${Date.now()}`,
        type: "personalized",
        title: reminderForm.title.trim(),
        description: reminderForm.description.trim() || "Please complete this reminder.",
        time: reminderForm.time,
        completed: false,
        alerted: false
      }
    ];
    setReminders(updatedReminders);
    syncReminders(updatedReminders);
    setReminderForm({ title: "", description: "", time: "" });
    setErrorMessage("");
  };

  // ==================================================
  // DISMISS REMINDER
  // ==================================================

  const dismissReminder = () => {
    setShowReminderPopup(false);
    setActiveReminder(null);
  };

  // ==================================================
  // ADD TEST REMINDER
  // ==================================================

  const addTestReminder = () => {
    const now = new Date();

    now.setMinutes(now.getMinutes() + 1);

    const reminderTime =
      `${String(now.getHours()).padStart(
        2,
        "0"
      )}:${String(now.getMinutes()).padStart(
        2,
        "0"
      )}`;

    const newReminder = {
      id: Date.now(),
      title: "Medicine Reminder",
      description:
        "Time to take your medicine.",
      time: reminderTime,
      completed: false,
      alerted: false
    };

    const updatedReminders = [
      ...reminders,
      newReminder
    ];

    setReminders(updatedReminders);

    syncReminders(updatedReminders);

    alert(
      `Test reminder set for ${reminderTime}`
    );
  };

  // ==================================================
  // LOGOUT
  // ==================================================

  const handleLogout = () => {
    localStorage.removeItem(
      "memoCarePatientId"
    );

    navigate("/login/patient");
  };

  // ==================================================
  // GET MRI PREDICTION DETAILS
  // ==================================================

  const getPredictionDetails = () => {
    if (!patient) {
      return {
        prediction: "Not available",
        confidence: null
      };
    }

    let prediction =
      patient.prediction ||
      "Not available";

    let confidence =
      patient.confidence ?? null;

    if (
      typeof prediction === "string" &&
      prediction.trim().startsWith("{")
    ) {
      try {
        const parsedPrediction =
          JSON.parse(prediction);

        prediction =
          parsedPrediction.prediction ||
          "Not available";

        confidence =
          parsedPrediction.confidence ??
          confidence;
      } catch (error) {
        console.error(
          "Prediction parsing error:",
          error
        );
      }
    }

    let formattedConfidence = null;

    if (
      confidence !== null &&
      confidence !== undefined &&
      confidence !== ""
    ) {
      const numericConfidence =
        Number(confidence);

      if (!Number.isNaN(numericConfidence)) {
        if (
          numericConfidence >= 0 &&
          numericConfidence <= 1
        ) {
          formattedConfidence =
            (
              numericConfidence * 100
            ).toFixed(2);
        } else {
          formattedConfidence =
            numericConfidence.toFixed(2);
        }
      }
    }

    return {
      prediction,
      confidence: formattedConfidence
    };
  };

  // ==================================================
  // LOADING SCREEN
  // ==================================================

  if (loading) {
    return (
      <div
        className="dashboard-page"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4f8f7",
          fontFamily:
            "Arial, Helvetica, sans-serif",
          color: "#24756f",
          fontSize: "20px",
          fontWeight: "600"
        }}
      >
        Loading your MemoCare profile...
      </div>
    );
  }

  // ==================================================
  // ERROR SCREEN
  // ==================================================

  if (!patient) {
    return (
      <div
        className="dashboard-page"
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4f8f7",
          fontFamily:
            "Arial, Helvetica, sans-serif",
          padding: "20px",
          textAlign: "center"
        }}
      >
        <h2
          style={{
            color: "#c0392b"
          }}
        >
          Could not load patient profile
        </h2>

        <p
          style={{
            color: "#56636c"
          }}
        >
          {errorMessage}
        </p>

        <button
          onClick={() =>
            navigate("/login/patient")
          }
          style={{
            marginTop: "15px",
            padding: "12px 22px",
            border: "none",
            borderRadius: "10px",
            background: "#24756f",
            color: "white",
            cursor: "pointer",
            fontSize: "15px"
          }}
        >
          Back to Login
        </button>
      </div>
    );
  }

  const predictionDetails =
    getPredictionDetails();

  const pendingReminders =
    reminders.filter(
      (reminder) => !reminder.completed
    );

  const safeZoneConfigured = Boolean(
    patient.safe_zone?.latitude &&
    patient.safe_zone?.longitude
  );
  const homeLocationMapsUrl = safeZoneConfigured
    ? `https://www.google.com/maps/search/?api=1&query=${patient.safe_zone.latitude},${patient.safe_zone.longitude}`
    : "";

  // ==================================================
  // STYLES
  // ==================================================

  const menuButtonStyle = {
    width: "100%",
    border: "none",
    background: "transparent",
    padding: "14px 15px",
    textAlign: "left",
    borderRadius: "10px",
    cursor: "pointer",
    fontSize: "15px",
    color: "#34434c",
    marginBottom: "5px"
  };

  const summaryCardStyle = {
    background: "#ffffff",
    padding: "22px",
    borderRadius: "16px",
    boxShadow:
      "0 5px 18px rgba(0,0,0,0.06)",
    border: "1px solid #edf1f0"
  };

  const dashboardCardStyle = {
    background: "#ffffff",
    padding: "26px",
    borderRadius: "18px",
    boxShadow:
      "0 5px 18px rgba(0,0,0,0.06)",
    border: "1px solid #edf1f0"
  };

  // ==================================================
  // DASHBOARD UI
  // ==================================================

  return (
    <div
      className="dashboard-page"
      style={{
        minHeight: "100vh",
        display: "flex",
        background: "#f4f8f7",
        fontFamily:
          "Arial, Helvetica, sans-serif"
      }}
    >
      {/* REMINDER POPUP */}

      {showReminderPopup &&
        activeReminder && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background:
                "rgba(0,0,0,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: "20px",
              boxSizing: "border-box"
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "450px",
                background: "#ffffff",
                borderRadius: "22px",
                padding: "30px",
                textAlign: "center",
                boxShadow:
                  "0 15px 50px rgba(0,0,0,0.25)"
              }}
            >
              <div
                style={{
                  fontSize: "60px",
                  marginBottom: "15px"
                }}
              >
                🔔
              </div>

              <h2
                style={{
                  color: "#c0392b",
                  marginBottom: "10px"
                }}
              >
                Reminder!
              </h2>

              <h3
                style={{
                  color: "#263640"
                }}
              >
                {activeReminder.title}
              </h3>

              <p
                style={{
                  color: "#56636c",
                  lineHeight: "1.6"
                }}
              >
                {activeReminder.description}
              </p>

              <div
                style={{
                  background: "#fff3cd",
                  padding: "12px",
                  borderRadius: "10px",
                  margin: "20px 0",
                  color: "#856404",
                  fontWeight: "bold"
                }}
              >
                ⏰ Scheduled Time:{" "}
                {activeReminder.time}
              </div>

              <div
                style={{
                  background: "#eef5ff",
                  padding: "12px",
                  borderRadius: "10px",
                  marginBottom: "20px",
                  color: "#345"
                }}
              >
                👨‍👩‍👧 Caregiver Alert:{" "}
                {patient.caregiver_name ||
                  "Caregiver"}{" "}
                will be notified if this reminder
                is not completed.
              </div>

              <button
                onClick={() =>
                  markReminderAsDone(
                    activeReminder.id
                  )
                }
                style={{
                  width: "100%",
                  border: "none",
                  padding: "15px",
                  borderRadius: "12px",
                  background: "#24756f",
                  color: "white",
                  fontSize: "17px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  marginBottom: "10px"
                }}
              >
                ✅ Mark as Done
              </button>

              <button
                onClick={dismissReminder}
                style={{
                  width: "100%",
                  border: "none",
                  padding: "13px",
                  borderRadius: "12px",
                  background: "#f1f3f4",
                  color: "#56636c",
                  fontSize: "15px",
                  cursor: "pointer"
                }}
              >
                Remind Me Again Later
              </button>
            </div>
          </div>
        )}

      {/* SIDEBAR */}

      <aside
        className="dashboard-sidebar"
        style={{
          width: "250px",
          minHeight: "100vh",
          background: "#ffffff",
          padding: "25px 15px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          borderRight:
            "1px solid #e5e9e8"
        }}
      >
        <div
          onClick={() =>
            navigate("/dashboard")
          }
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "22px",
            fontWeight: "bold",
            color: "#24756f",
            padding: "10px 15px 30px",
            cursor: "pointer"
          }}
        >
          <BrandMark />
          MemoCare AI
        </div>

        <div
          style={{
            flex: 1
          }}
        >
          <button
            style={{
              ...menuButtonStyle,
              background: "#e7f5f2",
              color: "#24756f",
              fontWeight: "bold"
            }}
            onClick={() =>
              navigate("/dashboard")
            }
          >
            <Icon name="dashboard" />
            <span>Dashboard</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/upload-memory")
            }
          >
            <Icon name="upload" />
            <span>Upload Memories</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/memories")
            }
          >
            <Icon name="memory" />
            <span>Memories</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/memory-game")
            }
          >
            <Icon name="game" />
            <span>Memory Game</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/ai-assistant")
            }
          >
            <Icon name="chat" />
            <span>AI Assistant</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/voice-assistant")
            }
          >
            <Icon name="voice" />
            <span>Voice Assistant</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/medicines")
            }
          >
            <Icon name="medicine" />
            <span>Medicines</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/reports")
            }
          >
            <Icon name="report" />
            <span>Reports</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/profile")
            }
          >
            <Icon name="user" />
            <span>Profile</span>
          </button>

          <button
            style={menuButtonStyle}
            onClick={() =>
              navigate("/settings")
            }
          >
            <Icon name="settings" />
            <span>Settings</span>
          </button>

          <button
            style={{
              ...menuButtonStyle,
              background: "#eef5ff",
              color: "#245b86",
              fontWeight: "bold"
            }}
            onClick={() => navigate("/settings")}
          >
            <Icon name="location" />
            <span>GPS Safe Zone</span>
          </button>
        </div>

        <button
          onClick={handleLogout}
          style={{
            border: "none",
            background: "#fff1f1",
            color: "#c0392b",
            padding: "14px",
            borderRadius: "10px",
            cursor: "pointer",
            fontSize: "15px",
            fontWeight: "bold"
          }}
        >
          <Icon name="logout" />
          <span>Logout</span>
        </button>
      </aside>

      {/* MAIN CONTENT */}

      <main
        className="dashboard-main"
        style={{
          flex: 1,
          padding: "35px",
          boxSizing: "border-box",
          overflow: "auto"
        }}
      >
        {/* HEADER */}

        <div
          className="dashboard-welcome"
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems: "center",
            marginBottom: "35px"
          }}
        >
          <div>
            <p
              style={{
                color: "#6b7a82",
                margin: "0 0 8px"
              }}
            >
              Your Personalized Memory Support
            </p>

            <h1
              style={{
                margin: "0",
                color: "#263640"
              }}
            >
              Hello,{" "}
              {patient.preferred_name ||
                patient.full_name}
            </h1>

            <p
              style={{
                color: "#6b7a82",
                marginTop: "10px"
              }}
            >
              Here's your personalized MemoCare
              summary.
            </p>
          </div>

          <button
            type="button"
            className="dashboard-avatar"
            aria-label="Open profile"
            onClick={() =>
              navigate("/profile")
            }
            style={{
              width: "60px",
              height: "60px",
              borderRadius: "50%",
              background: "#e7f5f2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              border: "2px solid #d4ebe6"
            }}
          >
            <Icon name="user" size={25} />
          </button>
        </div>

        <section
          className={`dashboard-surface dashboard-safe-zone${safeZoneConfigured ? " is-configured" : ""}`}
          style={{
            ...dashboardCardStyle,
            marginBottom: "25px",
            border: safeZoneConfigured
              ? "1px solid #b9dfd8"
              : "1px solid #f0d6a6",
            background: safeZoneConfigured ? "#f1faf8" : "#fffaf0"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "18px",
              flexWrap: "wrap"
            }}
          >
            <div>
              <h2 className="dashboard-section-title" style={{ margin: "0 0 8px", color: "#263640" }}>
                <Icon name="location" size={21} />
                GPS Safe Zone
              </h2>
              <p style={{ margin: "0 0 12px", color: "#65727d", lineHeight: "1.5" }}>
                {safeZoneConfigured
                  ? `Active: ${patient.safe_zone.radius_meters || 500} meter boundary. You and your caregiver will be alerted if you leave it.`
                  : "Not configured yet. Set your home or care location to activate GPS alerts."}
              </p>
              <div style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
                <input
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={safeZoneLatitude}
                  onChange={(event) => setSafeZoneLatitude(event.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
                <input
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={safeZoneLongitude}
                  onChange={(event) => setSafeZoneLongitude(event.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
                <input
                  type="number"
                  min="50"
                  placeholder="Radius in meters"
                  value={safeZoneRadius}
                  onChange={(event) => setSafeZoneRadius(event.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ccd6dc" }}
                />
              </div>
              {safeZoneMessage && (
                <p style={{ color: "#24756f", marginBottom: 0 }}>{safeZoneMessage}</p>
              )}
            </div>
            <button
              onClick={useCurrentLocationForSafeZone}
              style={{
                border: "none",
                borderRadius: "9px",
                padding: "12px 18px",
                background: "#24756f",
                color: "white",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              Use Current Location
            </button>
            <button
              onClick={saveSafeZone}
              style={{
                border: "none",
                borderRadius: "9px",
                padding: "12px 18px",
                background: "#24756f",
                color: "white",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              Save GPS Zone
            </button>
            {homeLocationMapsUrl && (
              <a
                href={homeLocationMapsUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  color: "#24756f",
                  fontWeight: "bold",
                  padding: "12px 4px"
                }}
              >
                See Home Location
              </a>
            )}
          </div>
        </section>

        {/* ACTIVE REMINDERS */}

        <section
          className="dashboard-surface dashboard-reminders"
          style={{
            ...dashboardCardStyle,
            marginBottom: "25px",
            border:
              pendingReminders.length > 0
                ? "2px solid #f3caca"
                : "1px solid #edf1f0"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              alignItems: "center",
              marginBottom: "15px"
            }}
          >
            <h2
              className="dashboard-section-title"
              style={{
                margin: 0,
                color: "#263640"
              }}
            >
              <Icon name="clock" size={21} />
              Active Reminders
            </h2>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                onClick={playReminderAlarm}
                style={{
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 10px",
                  background: "#fff8e8",
                  color: "#80652a",
                  cursor: "pointer",
                  fontWeight: "bold"
                }}
              >
                🔊 Enable Alarm Sound
              </button>
              <span
                style={{
                  background:
                    pendingReminders.length > 0
                      ? "#fff1f1"
                      : "#e7f5f2",
                  color:
                    pendingReminders.length > 0
                      ? "#c0392b"
                      : "#24756f",
                  padding: "7px 12px",
                  borderRadius: "20px",
                  fontWeight: "bold",
                  fontSize: "13px"
                }}
              >
                {pendingReminders.length} Pending
              </span>
            </div>
          </div>

          {pendingReminders.length > 0 ? (
            pendingReminders.map(
              (reminder) => (
                <div
                  key={reminder.id}
                  style={{
                    padding: "16px",
                    marginBottom: "12px",
                    background: "#fffafa",
                    border:
                      "1px solid #f4d6d6",
                    borderRadius: "12px",
                    display: "flex",
                    justifyContent:
                      "space-between",
                    alignItems: "center",
                    gap: "15px"
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: "0 0 6px",
                        color: "#263640"
                      }}
                    >
                      🔔 {reminder.title}
                    </h3>

                    <p
                      style={{
                        margin: "0 0 6px",
                        color: "#6b7a82"
                      }}
                    >
                      {reminder.description}
                    </p>

                    <strong
                      style={{
                        color: "#c0392b"
                      }}
                    >
                      ⏰ {reminder.time}
                    </strong>
                  </div>

                  <button
                    onClick={() =>
                      markReminderAsDone(
                        reminder.id
                      )
                    }
                    style={{
                      border: "none",
                      padding: "11px 16px",
                      borderRadius: "9px",
                      background: "#24756f",
                      color: "white",
                      cursor: "pointer",
                      fontWeight: "bold",
                      whiteSpace: "nowrap"
                    }}
                  >
                    ✓ Done
                  </button>
                </div>
              )
            )
          ) : (
            <div
              style={{
                textAlign: "center",
                padding: "25px",
                color: "#24756f"
              }}
            >
              🎉 No pending reminders! All tasks
              are completed.
            </div>
          )}

          <form onSubmit={addPersonalizedReminder} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", marginTop: "18px" }}>
            <input
              value={reminderForm.title}
              onChange={(event) => setReminderForm({ ...reminderForm, title: event.target.value })}
              placeholder="Reminder title, e.g. Call family"
              style={{ padding: "11px", border: "1px solid #d6dedc", borderRadius: "8px" }}
            />
            <input
              value={reminderForm.description}
              onChange={(event) => setReminderForm({ ...reminderForm, description: event.target.value })}
              placeholder="Details"
              style={{ padding: "11px", border: "1px solid #d6dedc", borderRadius: "8px" }}
            />
            <input
              type="time"
              value={reminderForm.time}
              onChange={(event) => setReminderForm({ ...reminderForm, time: event.target.value })}
              style={{ padding: "11px", border: "1px solid #d6dedc", borderRadius: "8px" }}
            />
            <button type="submit" style={{ border: "none", padding: "11px 16px", borderRadius: "8px", background: "#24756f", color: "white", cursor: "pointer", fontWeight: "bold" }}>
              Add Personalized Reminder
            </button>
          </form>

          <button
            onClick={addTestReminder}
            style={{
              marginTop: "10px",
              border: "none",
              padding: "10px 16px",
              borderRadius: "8px",
              cursor: "pointer",
              background: "#eef5ff",
              color: "#345",
              fontWeight: "bold"
            }}
          >
            🧪 Add Test Reminder
          </button>
        </section>

        {/* TODAY SUMMARY */}

        <section className="dashboard-today">
          <h2
            style={{
              color: "#263640",
              marginBottom: "10px"
            }}
          >
            Today's Summary
          </h2>

          <div
            className="dashboard-summary-card"
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "20px",
              marginBottom: "30px"
            }}
          >
            <div
              style={{
                ...summaryCardStyle,
                cursor: "pointer"
              }}
              onClick={() =>
                navigate("/medicines")
              }
            >
              <div
                style={{
                  fontSize: "28px"
                }}
              >
                <Icon name="medicine" size={27} />
              </div>

              <p
                style={{
                  color: "#777"
                }}
              >
                Medicines
              </p>

              <h3>
                {dashboardData.medicines.length > 0
                  ? `${dashboardData.medicines.length} scheduled`
                  : "Manage medicines"}
              </h3>
            </div>

          </div>
        </section>

        {/* PATIENT PROFILE AND MEMORY DETAILS */}

        <section
          className="dashboard-detail-grid"
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "20px",
            marginBottom: "25px"
          }}
        >
          {/* PATIENT PROFILE */}

          <div className="dashboard-surface" style={dashboardCardStyle}>
            <h2
              style={{
                marginBottom: "20px",
                color: "#263640"
              }}
            >
              <Icon name="user" size={20} /> Patient Profile
            </h2>

            <p>
              <strong>Name:</strong>{" "}
              {patient.full_name ||
                "Not specified"}
            </p>

            <p>
              <strong>Phone:</strong>{" "}
              {patient.phone ||
                "Not specified"}
            </p>

            <p>
              <strong>Age:</strong>{" "}
              {patient.age ||
                "Not specified"}
            </p>

            <p>
              <strong>Language:</strong>{" "}
              {patient.preferred_language ||
                "Not specified"}
            </p>

            <button
              onClick={() =>
                navigate("/profile")
              }
              style={{
                marginTop: "15px",
                border: "none",
                padding: "11px 18px",
                borderRadius: "9px",
                cursor: "pointer",
                background: "#e7f5f2",
                color: "#24756f",
                fontWeight: "bold"
              }}
            >
              Edit Profile
            </button>
          </div>

          {/* IMPORTANT PEOPLE */}

          <div className="dashboard-surface" style={dashboardCardStyle}>
            <h2 className="dashboard-section-title">
              <Icon name="family" size={20} /> Important People
            </h2>

            {patient.important_family_members
              ?.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                {patient.important_family_members.map(
                  (person, index) => (
                    <span
                      key={index}
                      style={{
                        background:
                          "#fff0f3",
                        padding: "9px 14px",
                        borderRadius:
                          "20px"
                      }}
                    >
                      {person}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p
                style={{
                  color: "#777"
                }}
              >
                No important people added yet.
              </p>
            )}
          </div>

          {/* IMPORTANT PLACES */}

          <div className="dashboard-surface" style={dashboardCardStyle}>
            <h2 className="dashboard-section-title">
              <Icon name="location" size={20} /> Important Places
            </h2>

            {patient.important_places?.length >
            0 ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                {patient.important_places.map(
                  (place, index) => (
                    <span
                      key={index}
                      style={{
                        background:
                          "#eef5ff",
                        padding: "9px 14px",
                        borderRadius:
                          "20px"
                      }}
                    >
                      {place}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p
                style={{
                  color: "#777"
                }}
              >
                No important places added yet.
              </p>
            )}
          </div>

          {/* FAVOURITE ACTIVITIES */}

          <div className="dashboard-surface" style={dashboardCardStyle}>
            <h2 className="dashboard-section-title">
              <Icon name="memory" size={20} /> Favourite Activities
            </h2>

            {patient.favourite_activities
              ?.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                {patient.favourite_activities.map(
                  (activity, index) => (
                    <span
                      key={index}
                      style={{
                        background:
                          "#f7f0ff",
                        padding: "9px 14px",
                        borderRadius:
                          "20px"
                      }}
                    >
                      {activity}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p
                style={{
                  color: "#777"
                }}
              >
                No favourite activities added yet.
              </p>
            )}
          </div>
        </section>

        {/* DAILY ROUTINE */}

        <section
          className="dashboard-surface"
          style={{
            ...dashboardCardStyle,
            marginBottom: "25px"
          }}
        >
          <h2 className="dashboard-section-title">
            <Icon name="routine" size={20} /> Daily Routine
          </h2>

          <p
            style={{
              color: "#56636c",
              lineHeight: "1.7"
            }}
          >
            {patient.daily_routine ||
              "Daily routine has not been added yet."}
          </p>
        </section>

        {/* CAREGIVER */}

        <section
          className="dashboard-surface"
          style={{
            ...dashboardCardStyle,
            marginBottom: "25px"
          }}
        >
          <h2 className="dashboard-section-title">
            <Icon name="family" size={20} /> Caregiver Information
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "20px"
            }}
          >
            <div>
              <p
                style={{
                  color: "#777"
                }}
              >
                Caregiver
              </p>

              <h3>
                {patient.caregiver_name ||
                  "Not specified"}
              </h3>
            </div>

            <div>
              <p
                style={{
                  color: "#777"
                }}
              >
                Relationship
              </p>

              <h3>
                {patient.caregiver_relationship ||
                  "Not specified"}
              </h3>
            </div>

            <div>
              <p
                style={{
                  color: "#777"
                }}
              >
                Phone
              </p>

              <h3>
                {patient.caregiver_phone ||
                  "Not specified"}
              </h3>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS */}

        <section className="dashboard-modules">
          <div className="dashboard-modules-heading">
            <div>
              <p>YOUR CARE TOOLS</p>
              <h2>Explore your modules</h2>
            </div>
            <span>Small steps, supported every day</span>
          </div>

          <div className="dashboard-module-grid">
            <button
              className="dashboard-module-card"
              onClick={() => navigate("/upload-memory")}
              type="button"
            >
              <span className="dashboard-module-icon"><Icon name="upload" size={24} /></span>
              <span className="dashboard-module-copy">
                <strong>Upload memories</strong>
                <small>Save a moment to revisit</small>
              </span>
              <span className="dashboard-module-arrow" aria-hidden="true">↗</span>
            </button>

            <button
              className="dashboard-module-card"
              onClick={() => navigate("/memory-game")}
              type="button"
            >
              <span className="dashboard-module-icon"><Icon name="game" size={24} /></span>
              <span className="dashboard-module-copy">
                <strong>Memory game</strong>
                <small>Enjoy a gentle brain exercise</small>
              </span>
              <span className="dashboard-module-arrow" aria-hidden="true">↗</span>
            </button>

            <button
              className="dashboard-module-card"
              onClick={() => navigate("/ai-assistant")}
              type="button"
            >
              <span className="dashboard-module-icon"><Icon name="chat" size={24} /></span>
              <span className="dashboard-module-copy">
                <strong>AI assistant</strong>
                <small>Get help with everyday questions</small>
              </span>
              <span className="dashboard-module-arrow" aria-hidden="true">↗</span>
            </button>

            <button
              className="dashboard-module-card"
              onClick={() => navigate("/voice-assistant")}
              type="button"
            >
              <span className="dashboard-module-icon"><Icon name="voice" size={24} /></span>
              <span className="dashboard-module-copy">
                <strong>Voice assistant</strong>
                <small>Talk through hands-free support</small>
              </span>
              <span className="dashboard-module-arrow" aria-hidden="true">↗</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
