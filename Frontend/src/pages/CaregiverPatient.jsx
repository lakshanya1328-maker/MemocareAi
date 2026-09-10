import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

const API_BASE_URL = "http://127.0.0.1:8000";

function getMemoryImageUrl(memory) {
  if (memory.image_url) return memory.image_url;
  if (memory.image_filename) {
    return `${API_BASE_URL}/uploads/memories/${memory.image_filename}`;
  }
  return "";
}

function CaregiverPatient() {
  const { patientId } = useParams();
  const navigate = useNavigate();

  // ==========================================
  // STATE
  // ==========================================

  const [patient, setPatient] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [memories, setMemories] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [memoryForm, setMemoryForm] = useState({ title: "", description: "", event_date: "", event_time: "", location: "", file: null });
  const [medicineForm, setMedicineForm] = useState({ medicine_name: "", dosage: "", schedule_time: "", instructions: "" });
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [profileForm, setProfileForm] = useState({ full_name: "", preferred_name: "", age: "", gender: "", email: "", phone: "", city: "", daily_routine: "" });
  const [editingProfile, setEditingProfile] = useState(false);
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

  // ==========================================
  // LOAD PATIENT DETAILS
  // ==========================================

  const loadPatient = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      // Get caregiver ID saved during login
      const caregiverId = localStorage.getItem(
        "memoCareCaregiverId"
      );

      // Check caregiver ID
      if (!caregiverId) {
        throw new Error(
          "Caregiver ID not found. Please login again."
        );
      }

      // Check patient ID from URL
      if (!patientId) {
        throw new Error(
          "Patient ID not found."
        );
      }

      // Load patient details from backend
      const response = await fetch(
        `http://127.0.0.1:8000/caregivers/${caregiverId}/patients/${patientId}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not load patient details"
        );
      }

      // Save patient details
      setPatient(
        data.patient || data || null
      );

      const loadedPatient = data.patient || data;
      setProfileForm({
        full_name: loadedPatient.full_name || "",
        preferred_name: loadedPatient.preferred_name || "",
        age: loadedPatient.age || "",
        gender: loadedPatient.gender || "",
        email: loadedPatient.email || "",
        phone: loadedPatient.phone || "",
        city: loadedPatient.city || "",
        daily_routine: loadedPatient.daily_routine || ""
      });

      // Save medicines
      setMedicines(
        data.medicines || []
      );

      // Save memories
      setMemories(
        data.memories || []
      );

      setReminders(data.reminders || []);
      setMeals(data.meals || []);

      setMessage("");

    } catch (error) {

      console.error(
        "Patient details error:",
        error
      );

      setMessage(
        error.message ||
        "Unable to connect to the server"
      );

    } finally {

      if (showLoading) {
        setLoading(false);
      }

    }
  };

  const caregiverId = () => localStorage.getItem("memoCareCaregiverId");

  const request = async (url, options = {}) => {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Request failed");
    return data;
  };

  const saveMedicine = async (event) => {
    event.preventDefault();
    try {
      const id = editingMedicine?._id;
      await request(id
        ? `http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/medicines/${id}`
        : `http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/medicines`, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(medicineForm)
      });
      setMedicineForm({ medicine_name: "", dosage: "", schedule_time: "", instructions: "" });
      setEditingMedicine(null);
      setMessage("Medicine saved successfully.");
      await loadPatient(false);
    } catch (error) { setMessage(error.message); }
  };

  const removeMedicine = async (id) => {
    if (!window.confirm("Delete this medicine?")) return;
    try {
      await request(`http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/medicines/${id}`, { method: "DELETE" });
      await loadPatient(false);
      setMessage("Medicine deleted.");
    } catch (error) { setMessage(error.message); }
  };

  const saveMemory = async (event) => {
    event.preventDefault();
    try {
      if (editingMemory) {
        await request(`http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/memories/${editingMemory._id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...memoryForm, file: undefined })
        });
      } else {
        const formData = new FormData();
        Object.entries(memoryForm).forEach(([key, value]) => { if (value) formData.append(key, value); });
        await request(`http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/memories/upload`, { method: "POST", body: formData });
      }
      setMemoryForm({ title: "", description: "", event_date: "", event_time: "", location: "", file: null });
      setEditingMemory(null);
      setMessage("Memory saved successfully.");
      await loadPatient(false);
    } catch (error) { setMessage(error.message); }
  };

  const removeMemory = async (id) => {
    if (!window.confirm("Delete this memory?")) return;
    try {
      await request(`http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}/memories/${id}`, { method: "DELETE" });
      await loadPatient(false);
      setMessage("Memory deleted.");
    } catch (error) { setMessage(error.message); }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    try {
      await request(`http://127.0.0.1:8000/caregivers/${caregiverId()}/patients/${patientId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profileForm, age: profileForm.age ? Number(profileForm.age) : null })
      });
      setEditingProfile(false);
      setMessage("Patient profile updated successfully.");
      await loadPatient(false);
    } catch (error) { setMessage(error.message); }
  };


  // ==========================================
  // INITIAL LOAD + AUTO REFRESH
  // ==========================================

  useEffect(() => {

    loadPatient();

    const interval = setInterval(() => {
      loadPatient(false);
    }, 30000);

    return () => {
      clearInterval(interval);
    };

  }, [patientId]);


  // ==========================================
  // OVERDUE MEDICINES
  // ==========================================

  const overdueMedicines = medicines.filter(
    (medicine) =>
      medicine.overdue === true &&
      String(medicine.status || "").trim().toLowerCase() !== "taken" &&
      String(medicine.status || "").trim().toLowerCase() !== "completed"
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
          fontSize: "20px",
          color: "#24756f",
          fontFamily:
            "Arial, Helvetica, sans-serif",
          background:
            "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)"
        }}
      >
        Loading patient details...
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
        background:
          "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",
        padding: "30px",
        fontFamily:
          "Arial, Helvetica, sans-serif",
        boxSizing: "border-box"
      }}
    >


      {/* ====================================== */}
      {/* TOP NAVIGATION */}
      {/* ====================================== */}

      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto 25px auto",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "15px",
          flexWrap: "wrap"
        }}
      >

        <div
          style={{
            fontSize: "24px",
            fontWeight: "bold",
            color: "#24756f"
          }}
        >
          ❤️ MemoCare Caregiver
        </div>


        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap"
          }}
        >

          <button
            onClick={() => loadPatient(true)}
            style={{
              border: "none",
              background: "#e7f5f2",
              color: "#24756f",
              padding: "12px 16px",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            🔄 Refresh
          </button>


          <button
            onClick={() =>
              navigate("/caregiver-dashboard")
            }
            style={{
              border: "none",
              background: "#24756f",
              color: "white",
              padding: "12px 18px",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            ← Back to Dashboard
          </button>

        </div>

      </div>



      {/* ====================================== */}
      {/* MAIN CONTENT */}
      {/* ====================================== */}

      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto"
        }}
      >


        {/* ERROR MESSAGE */}

        {message && (

          <div
            style={{
              background: "#fff1f1",
              color: "#c0392b",
              padding: "15px",
              borderRadius: "12px",
              marginBottom: "20px"
            }}
          >
            ⚠ {message}
          </div>

        )}



        {/* PATIENT HEADER */}

        <div
          style={{
            background: "white",
            padding: "30px",
            borderRadius: "20px",
            marginBottom: "25px",
            boxShadow:
              "0 8px 30px rgba(0,0,0,0.07)"
          }}
        >

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "20px",
              flexWrap: "wrap"
            }}
          >

            <div
              style={{
                width: "75px",
                height: "75px",
                borderRadius: "50%",
                background: "#e7f5f2",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                fontSize: "38px"
              }}
            >
              👤
            </div>


            <div>

              <h1
                style={{
                  margin: 0,
                  color: "#263640"
                }}
              >
                {patient?.full_name || "Patient"}
              </h1>


              {patient?.preferred_name && (

                <p
                  style={{
                    margin: "8px 0",
                    color: "#24756f",
                    fontWeight: "bold"
                  }}
                >
                  Preferred Name: {patient.preferred_name}
                </p>

              )}


              <p
                style={{
                  margin: "5px 0",
                  color: "#65727d"
                }}
              >
                📞 {patient?.phone || "Phone not specified"}
              </p>


              <p
                style={{
                  margin: "5px 0",
                  color: "#65727d"
                }}
              >
                🎂 Age: {patient?.age || "Not specified"}
              </p>

            </div>

          </div>

        </div>


        <div style={{ background: "white", padding: "28px", borderRadius: "20px", marginBottom: "25px", boxShadow: "0 8px 30px rgba(0,0,0,0.06)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, color: "#263640" }}>👤 Patient Profile</h2>
            <button type="button" onClick={() => setEditingProfile(!editingProfile)} style={secondaryButtonStyle}>{editingProfile ? "Cancel" : "Edit Profile"}</button>
          </div>
          {editingProfile ? (
            <form onSubmit={saveProfile} style={{ display: "grid", gap: "12px", marginTop: "18px" }}>
              {[["full_name", "Full name"], ["preferred_name", "Preferred name"], ["age", "Age"], ["gender", "Gender"], ["email", "Email"], ["phone", "Phone"], ["city", "City"]].map(([key, placeholder]) => (
                <input key={key} type={key === "age" ? "number" : key === "email" ? "email" : "text"} placeholder={placeholder} value={profileForm[key]} onChange={(event) => setProfileForm({ ...profileForm, [key]: event.target.value })} style={fieldStyle} />
              ))}
              <textarea placeholder="Daily routine" value={profileForm.daily_routine} onChange={(event) => setProfileForm({ ...profileForm, daily_routine: event.target.value })} style={{ ...fieldStyle, minHeight: "90px" }} />
              <button type="submit" style={primaryButtonStyle}>Save Patient Profile</button>
            </form>
          ) : (
            <p style={{ color: "#65727d", lineHeight: "1.8", marginBottom: 0 }}>
              {patient?.email || "No email"} · {patient?.city || "No city"} · {patient?.gender || "Gender not specified"}
            </p>
          )}
        </div>



        {/* OVERDUE ALERT */}

        {overdueMedicines.length > 0 && (

          <div
            style={{
              background: "#fff4e5",
              border: "1px solid #f5c27d",
              padding: "22px",
              borderRadius: "16px",
              marginBottom: "25px"
            }}
          >

            <h3
              style={{
                marginTop: 0,
                color: "#d35400"
              }}
            >
              ⚠️ Medicine Attention Required
            </h3>


            <p
              style={{
                color: "#7a4b00",
                marginBottom: "15px"
              }}
            >
              {overdueMedicines.length} medicine
              {overdueMedicines.length > 1
                ? "s are"
                : " is"}{" "}
              overdue for this patient.
            </p>


            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap"
              }}
            >

              {overdueMedicines.map(
                (medicine, index) => (

                  <div
                    key={
                      medicine._id ||
                      medicine.id ||
                      index
                    }
                    style={{
                      background: "white",
                      padding: "10px 15px",
                      borderRadius: "8px",
                      color: "#b8441f",
                      fontWeight: "bold"
                    }}
                  >
                    💊{" "}
                    {medicine.medicine_name ||
                      medicine.name ||
                      "Medicine"}
                  </div>

                )
              )}

            </div>

          </div>

        )}



        {/* SUMMARY CARDS */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "20px",
            marginBottom: "25px"
          }}
        >

          {/* MEDICINES */}

          <div
            style={{
              background: "white",
              padding: "22px",
              borderRadius: "16px",
              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div style={{ fontSize: "30px" }}>
              💊
            </div>

            <p style={{ color: "#65727d" }}>
              Medicines
            </p>

            <h2
              style={{
                margin: 0,
                color: "#24756f"
              }}
            >
              {medicines.length}
            </h2>

          </div>



          {/* MEMORIES */}

          <div
            style={{
              background: "white",
              padding: "22px",
              borderRadius: "16px",
              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div style={{ fontSize: "30px" }}>
              🧠
            </div>

            <p style={{ color: "#65727d" }}>
              Memories
            </p>

            <h2
              style={{
                margin: 0,
                color: "#24756f"
              }}
            >
              {memories.length}
            </h2>

          </div>



          {/* OVERDUE */}

          <div
            style={{
              background: "white",
              padding: "22px",
              borderRadius: "16px",
              boxShadow:
                "0 5px 15px rgba(0,0,0,0.05)"
            }}
          >

            <div style={{ fontSize: "30px" }}>
              🔔
            </div>

            <p style={{ color: "#65727d" }}>
              Overdue Medicines
            </p>

            <h2
              style={{
                margin: 0,
                color:
                  overdueMedicines.length > 0
                    ? "#e67e22"
                    : "#24756f"
              }}
            >
              {overdueMedicines.length}
            </h2>

          </div>

        </div>


        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "25px" }}>
          <div style={summaryStyle}><strong>🍽️ Meals</strong><span>{meals.length} recorded</span></div>
          <div style={summaryStyle}><strong>🔔 Personalized Reminders</strong><span>{reminders.length} active records</span></div>
        </div>



        {/* DAILY ROUTINE */}

        <div
          style={{
            background: "white",
            padding: "28px",
            borderRadius: "20px",
            marginBottom: "25px",
            boxShadow:
              "0 8px 30px rgba(0,0,0,0.06)"
          }}
        >

          <h2
            style={{
              marginTop: 0,
              color: "#263640"
            }}
          >
            📅 Daily Routine
          </h2>

          <p
            style={{
              color: "#65727d",
              lineHeight: "1.8",
              whiteSpace: "pre-line"
            }}
          >
            {patient?.daily_routine ||
              "No daily routine added yet."}
          </p>

        </div>



        {/* MEDICINES */}

        <div style={{ background: "white", padding: "28px", borderRadius: "20px", marginBottom: "25px", boxShadow: "0 8px 30px rgba(0,0,0,0.06)" }}>
          <h2 style={{ marginTop: 0, color: "#263640" }}>{editingMedicine ? "✏️ Edit Medicine" : "➕ Add Medicine"}</h2>
          <form onSubmit={saveMedicine} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
            {[["medicine_name", "Medicine name"], ["dosage", "Dosage"], ["schedule_time", "Time"], ["instructions", "Instructions"]].map(([key, placeholder]) => (
              <input key={key} required={key === "medicine_name"} type={key === "schedule_time" ? "time" : "text"} placeholder={placeholder} value={medicineForm[key]} onChange={(event) => setMedicineForm({ ...medicineForm, [key]: event.target.value })} style={fieldStyle} />
            ))}
            <button type="submit" style={primaryButtonStyle}>{editingMedicine ? "Save Changes" : "Add Medicine"}</button>
            {editingMedicine && <button type="button" onClick={() => { setEditingMedicine(null); setMedicineForm({ medicine_name: "", dosage: "", schedule_time: "", instructions: "" }); }} style={secondaryButtonStyle}>Cancel</button>}
          </form>
        </div>

        <div
          style={{
            background: "white",
            padding: "28px",
            borderRadius: "20px",
            marginBottom: "25px",
            boxShadow:
              "0 8px 30px rgba(0,0,0,0.06)"
          }}
        >

          <h2
            style={{
              marginTop: 0,
              color: "#263640"
            }}
          >
            💊 Medicines
          </h2>


          {medicines.length === 0 ? (

            <div
              style={{
                textAlign: "center",
                padding: "30px",
                color: "#777"
              }}
            >
              💊

              <p>
                No medicines added yet.
              </p>

            </div>

          ) : (

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "18px"
              }}
            >

              {medicines.map(
                (medicine, index) => (

                  <div
                    key={
                      medicine._id ||
                      medicine.id ||
                      index
                    }
                    style={{
                      padding: "20px",
                      border:
                        medicine.overdue
                          ? "2px solid #e07a5f"
                          : "1px solid #e1e8e6",
                      borderRadius: "15px",
                      background:
                        medicine.status === "taken"
                          ? "#f1faf5"
                          : medicine.overdue
                          ? "#fff5f2"
                          : "#ffffff"
                    }}
                  >

                    <div
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        alignItems:
                          "flex-start",
                        gap: "10px"
                      }}
                    >

                      <h3
                        style={{
                          marginTop: 0,
                          color: "#263640"
                        }}
                      >
                        💊{" "}
                        {medicine.medicine_name ||
                          medicine.name ||
                          "Medicine"}
                      </h3>


                      <span
                        style={{
                          padding: "6px 10px",
                          borderRadius: "20px",
                          background:
                            medicine.status === "taken"
                              ? "#dff3e8"
                              : "#fff3d6",
                          color:
                            medicine.status === "taken"
                              ? "#26734d"
                              : "#9a6b00",
                          fontSize: "12px",
                          fontWeight: "bold",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {medicine.status === "taken"
                          ? "✓ Taken"
                          : "⏳ Pending"}
                      </span>

                    </div>


                    {medicine.overdue && (

                      <div
                        style={{
                          padding: "8px 10px",
                          background: "#ffe3da",
                          color: "#b8441f",
                          borderRadius: "8px",
                          fontWeight: "bold",
                          fontSize: "13px",
                          marginBottom: "12px"
                        }}
                      >
                        ⚠{" "}
                        {medicine.minutes_overdue || 0}
                        {" "}min overdue
                      </div>

                    )}


                    <div
                      style={{
                        color: "#58666e",
                        lineHeight: "1.8"
                      }}
                    >

                      <p>
                        <strong>Dosage:</strong>{" "}
                        {medicine.dosage ||
                          "Not specified"}
                      </p>

                      <p>
                        <strong>
                          Reminder Time:
                        </strong>{" "}
                        {medicine.schedule_time ||
                          medicine.time ||
                          "Not specified"}
                      </p>

                      <p>
                        <strong>
                          Instructions:
                        </strong>{" "}
                        {medicine.instructions ||
                          "None"}
                      </p>

                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button type="button" onClick={() => { setEditingMedicine(medicine); setMedicineForm({ medicine_name: medicine.medicine_name || "", dosage: medicine.dosage || "", schedule_time: medicine.schedule_time || "", instructions: medicine.instructions || "" }); }} style={secondaryButtonStyle}>Edit</button>
                        <button type="button" onClick={() => removeMedicine(medicine._id)} style={dangerButtonStyle}>Delete</button>
                      </div>

                    </div>

                  </div>

                )
              )}

            </div>

          )}

        </div>



        {/* MEMORIES */}

        <div style={{ background: "white", padding: "28px", borderRadius: "20px", marginBottom: "25px", boxShadow: "0 8px 30px rgba(0,0,0,0.06)" }}>
          <h2 style={{ marginTop: 0, color: "#263640" }}>{editingMemory ? "✏️ Edit Memory" : "➕ Add Memory"}</h2>
          <form onSubmit={saveMemory} style={{ display: "grid", gap: "12px" }}>
            <input required placeholder="Memory title" value={memoryForm.title} onChange={(event) => setMemoryForm({ ...memoryForm, title: event.target.value })} style={fieldStyle} />
            <textarea placeholder="What happened?" value={memoryForm.description} onChange={(event) => setMemoryForm({ ...memoryForm, description: event.target.value })} style={{ ...fieldStyle, minHeight: "90px" }} />
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <input type="date" value={memoryForm.event_date} onChange={(event) => setMemoryForm({ ...memoryForm, event_date: event.target.value })} style={fieldStyle} />
              <input type="time" value={memoryForm.event_time} onChange={(event) => setMemoryForm({ ...memoryForm, event_time: event.target.value })} style={fieldStyle} />
              <input placeholder="Location" value={memoryForm.location} onChange={(event) => setMemoryForm({ ...memoryForm, location: event.target.value })} style={fieldStyle} />
            </div>
            {!editingMemory && <input required type="file" accept="image/png,image/jpeg" onChange={(event) => setMemoryForm({ ...memoryForm, file: event.target.files[0] })} style={fieldStyle} />}
            <button type="submit" style={primaryButtonStyle}>{editingMemory ? "Save Changes" : "Add Memory"}</button>
            {editingMemory && <button type="button" onClick={() => { setEditingMemory(null); setMemoryForm({ title: "", description: "", event_date: "", event_time: "", location: "", file: null }); }} style={secondaryButtonStyle}>Cancel</button>}
          </form>
        </div>

        <div
          style={{
            background: "white",
            padding: "28px",
            borderRadius: "20px",
            marginBottom: "25px",
            boxShadow:
              "0 8px 30px rgba(0,0,0,0.06)"
          }}
        >

          <h2
            style={{
              marginTop: 0,
              color: "#263640"
            }}
          >
            🧠 Memories
          </h2>


          {memories.length === 0 ? (

            <div
              style={{
                textAlign: "center",
                padding: "30px",
                color: "#777"
              }}
            >
              🧠

              <p>
                No memories added yet.
              </p>

            </div>

          ) : (

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "18px"
              }}
            >

              {memories.map(
                (memory, index) => (

                  <div
                    key={
                      memory._id ||
                      memory.id ||
                      index
                    }
                    style={{
                      padding: "20px",
                      background: "#f4f8f7",
                      borderRadius: "15px",
                      border:
                        "1px solid #e2ece9"
                    }}
                  >

                    {getMemoryImageUrl(memory) && (
                      <img
                        src={getMemoryImageUrl(memory)}
                        alt={memory.title || memory.memory_title || "Memory"}
                        onClick={() => setSelectedImage({
                          url: getMemoryImageUrl(memory),
                          title: memory.title || memory.memory_title || "Memory"
                        })}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                        style={{
                          width: "100%",
                          height: "180px",
                          objectFit: "cover",
                          borderRadius: "10px",
                          display: "block",
                          marginBottom: "15px",
                          cursor: "zoom-in"
                        }}
                      />
                    )}

                    <h3
                      style={{
                        marginTop: 0,
                        color: "#263640"
                      }}
                    >
                      🧠{" "}
                      {memory.title ||
                        memory.memory_title ||
                        "Memory"}
                    </h3>


                    <p
                      style={{
                        color: "#65727d",
                        lineHeight: "1.7",
                        whiteSpace: "pre-line"
                      }}
                    >
                      {memory.description ||
                        memory.memory_text ||
                        memory.content ||
                        "No description available."}
                    </p>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button type="button" onClick={() => { setEditingMemory(memory); setMemoryForm({ title: memory.title || "", description: memory.description || "", event_date: memory.event_date || "", event_time: memory.event_time || "", location: memory.location || "", file: null }); }} style={secondaryButtonStyle}>Edit</button>
                      <button type="button" onClick={() => removeMemory(memory._id)} style={dangerButtonStyle}>Delete</button>
                    </div>

                  </div>

                )
              )}

            </div>

          )}

        </div>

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



        {/* IMPORTANT PLACES */}

        <div
          style={{
            background: "white",
            padding: "28px",
            borderRadius: "20px",
            marginBottom: "25px",
            boxShadow:
              "0 8px 30px rgba(0,0,0,0.06)"
          }}
        >

          <h2
            style={{
              marginTop: 0,
              color: "#263640"
            }}
          >
            📍 Important Places
          </h2>


          {!patient?.important_places ||
          patient.important_places.length === 0 ? (

            <p
              style={{
                color: "#777"
              }}
            >
              No important places added yet.
            </p>

          ) : (

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px"
              }}
            >

              {patient.important_places.map(
                (place, index) => (

                  <div
                    key={index}
                    style={{
                      background: "#e7f5f2",
                      color: "#24756f",
                      padding: "12px 16px",
                      borderRadius: "10px",
                      fontWeight: "bold"
                    }}
                  >
                    📍{" "}
                    {typeof place === "string"
                      ? place
                      : place.name ||
                        place.place_name ||
                        "Important place"}
                  </div>

                )
              )}

            </div>

          )}

        </div>

      </div>

    </div>

  );
}

const fieldStyle = {
  width: "100%",
  padding: "12px",
  border: "1px solid #d6dedc",
  borderRadius: "8px",
  boxSizing: "border-box",
  font: "inherit"
};

const summaryStyle = {
  background: "white",
  padding: "18px",
  borderRadius: "14px",
  boxShadow: "0 5px 15px rgba(0,0,0,0.05)",
  color: "#263640",
  display: "flex",
  flexDirection: "column",
  gap: "8px"
};

const primaryButtonStyle = {
  border: "none",
  padding: "12px 16px",
  borderRadius: "8px",
  background: "#24756f",
  color: "white",
  cursor: "pointer",
  fontWeight: "bold"
};

const secondaryButtonStyle = {
  border: "1px solid #24756f",
  padding: "10px 14px",
  borderRadius: "8px",
  background: "white",
  color: "#24756f",
  cursor: "pointer",
  fontWeight: "bold"
};

const dangerButtonStyle = {
  ...secondaryButtonStyle,
  borderColor: "#c0392b",
  color: "#c0392b"
};

export default CaregiverPatient;