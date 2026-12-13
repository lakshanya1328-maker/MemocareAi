import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "../config";

// ==================================================
// MemoCare Reminder Engine
//
// Mount this ONCE, near the top of your patient-side
// layout (e.g. inside App.js, above your <Routes>, so
// it stays alive no matter which patient page is open).
// It does three things:
//
// 1. Polls /medicines/{patientId} every 30 seconds and
//    fires a browser notification + spoken reminder the
//    moment a medicine's reminder time arrives (and it's
//    still marked pending).
// 2. Polls /memories/{patientId} once and, if no memory
//    has been logged today, nudges the patient once
//    (after 6 PM) to log one.
// 3. Shows an in-app popup for both, in addition to the
//    browser Notification.
//
// It renders nothing when there's no active reminder.
// ==================================================

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function notify(title, body) {
  if (!("Notification" in window)) return;

  if (Notification.permission === "granted") {
    new Notification(title, { body, icon: undefined });
  }
}

function ReminderEngine() {
  const patientId = localStorage.getItem("memoCarePatientId");

  const [activeReminder, setActiveReminder] = useState(null);
  // shape: { type: "medicine" | "memory", medicineId, title, body }

  // Tracks which reminders we've already fired, so we
  // don't repeat the same alert every 30-second poll.
  const firedKeysRef = useRef(new Set());

  useEffect(() => {
    if (!patientId) return;

    // Ask for notification permission once, up front.
    if (
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission();
    }

    const checkMedicineReminders = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/medicines/${patientId}`
        );
        const data = await response.json();

        if (!response.ok || !data.medicines) return;

        const now = new Date();
        const currentHHMM = now
          .toTimeString()
          .slice(0, 5); // "HH:MM"
        const todayKey = now.toDateString();

        for (const medicine of data.medicines) {
          if (medicine.status === "taken") continue;
          if (!medicine.schedule_time) continue;

          const fireKey = `med-${medicine._id}-${todayKey}-${medicine.schedule_time}`;

          const isTimeNow =
            medicine.schedule_time === currentHHMM;

          if (isTimeNow && !firedKeysRef.current.has(fireKey)) {
            firedKeysRef.current.add(fireKey);

            const title = "💊 Medicine Reminder";
            const body = `Time to take ${medicine.medicine_name}${
              medicine.dosage ? ` (${medicine.dosage})` : ""
            }`;

            notify(title, body);
            speak(
              `It's time to take your medicine, ${medicine.medicine_name}.`
            );

            setActiveReminder({
              type: "medicine",
              medicineId: medicine._id,
              title,
              body,
            });
          }
        }
      } catch (error) {
        console.error("Reminder check failed:", error);
      }
    };

    const checkMemoryReminder = async () => {
      try {
        const now = new Date();
        const todayKey = now.toDateString();
        const memoryFireKey = `memory-${todayKey}`;

        // Only nudge in the evening, and only once per day.
        if (now.getHours() < 18) return;
        if (firedKeysRef.current.has(memoryFireKey)) return;

        const response = await fetch(
          `${API_BASE_URL}/memories/${patientId}`
        );
        const data = await response.json();

        if (!response.ok || !data.memories) return;

        const loggedToday = data.memories.some((memory) => {
          if (!memory.created_at) return false;
          return (
            new Date(memory.created_at).toDateString() ===
            todayKey
          );
        });

        if (!loggedToday) {
          firedKeysRef.current.add(memoryFireKey);

          const title = "MemoCare";
          const body =
            "You haven't saved a memory today. Want to add one?";

          notify(title, body);
          speak(
            "Don't forget to save today's memory in MemoCare."
          );

          setActiveReminder({
            type: "memory",
            title,
            body,
          });
        }
      } catch (error) {
        console.error("Memory reminder check failed:", error);
      }
    };

    // Run once immediately, then every 30 seconds.
    checkMedicineReminders();
    checkMemoryReminder();

    const interval = setInterval(() => {
      checkMedicineReminders();
      checkMemoryReminder();
    }, 30000);

    return () => clearInterval(interval);
  }, [patientId]);

  const markTaken = async () => {
    if (!activeReminder || activeReminder.type !== "medicine") {
      setActiveReminder(null);
      return;
    }

    try {
      await fetch(
        `${API_BASE_URL}/medicines/${activeReminder.medicineId}/status`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "taken" }),
        }
      );
    } catch (error) {
      console.error("Failed to mark medicine as taken:", error);
    }

    setActiveReminder(null);
  };

  if (!activeReminder) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "20px",
        right: "20px",
        zIndex: 9999,
        maxWidth: "340px",
        background: "#ffffff",
        borderRadius: "16px",
        padding: "20px",
        boxShadow: "0 10px 35px rgba(0,0,0,0.20)",
        border: "1px solid #d5ebe6",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div
        style={{
          fontSize: "17px",
          fontWeight: "bold",
          color: "#263640",
          marginBottom: "8px",
        }}
      >
        {activeReminder.title}
      </div>

      <div
        style={{
          fontSize: "15px",
          color: "#53616b",
          marginBottom: "16px",
          lineHeight: "1.5",
        }}
      >
        {activeReminder.body}
      </div>

      <div style={{ display: "flex", gap: "10px" }}>
        {activeReminder.type === "medicine" && (
          <button
            onClick={markTaken}
            style={{
              flex: 1,
              border: "none",
              background: "#24756f",
              color: "#ffffff",
              padding: "10px",
              borderRadius: "9px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "14px",
            }}
          >
            ✓ Mark Taken
          </button>
        )}

        <button
          onClick={() => setActiveReminder(null)}
          style={{
            flex: activeReminder.type === "medicine" ? "0 0 auto" : 1,
            border: "1px solid #ccd6dc",
            background: "#ffffff",
            color: "#53616b",
            padding: "10px 16px",
            borderRadius: "9px",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "14px",
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

export default ReminderEngine;