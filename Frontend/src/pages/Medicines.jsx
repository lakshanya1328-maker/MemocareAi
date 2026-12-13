import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function Medicines() {
  const navigate = useNavigate();

  const patientId = localStorage.getItem("memoCarePatientId");

  const [medicines, setMedicines] = useState([]);
  const [medicineName, setMedicineName] = useState("");
  const [dosage, setDosage] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [instructions, setInstructions] = useState("");

  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");

  // ==================================================
  // REMINDER STORAGE HELPERS
  // ==================================================

  const getStoredReminders = () => {
    try {
      const stored = localStorage.getItem(
        "memoCareReminders"
      );

      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error(
        "Unable to read reminders:",
        error
      );

      return [];
    }
  };


  const saveReminders = (
    updatedReminders
  ) => {
    localStorage.setItem(
      "memoCareReminders",
      JSON.stringify(updatedReminders)
    );
  };


  // ==================================================
  // CREATE MEDICINE REMINDER
  // ==================================================

  const createMedicineReminder = (
    medicine
  ) => {
    if (!medicine.schedule_time) {
      return;
    }

    const existingReminders =
      getStoredReminders();

    const reminderId =
      `medicine-${medicine._id}`;

    const alreadyExists =
      existingReminders.some(
        reminder =>
          reminder.id === reminderId
      );

    if (alreadyExists) {
      return;
    }

    const newReminder = {
      id: reminderId,

      medicineId:
        medicine._id,

      type:
        "medicine",

      title:
        `Take ${medicine.medicine_name}`,

      description:
        medicine.instructions
          ? medicine.instructions
          : medicine.dosage
          ? `Dosage: ${medicine.dosage}`
          : "Please take your prescribed medicine.",

      time:
        medicine.schedule_time,

      completed:
        medicine.status === "taken",

      alerted:
        false
    };

    const updatedReminders = [
      ...existingReminders,
      newReminder
    ];

    saveReminders(
      updatedReminders
    );
  };


  // ==================================================
  // UPDATE MEDICINE REMINDER
  // ==================================================

  const updateMedicineReminder = (
    medicineId,
    medicineData
  ) => {
    const existingReminders =
      getStoredReminders();

    const reminderId =
      `medicine-${medicineId}`;

    const reminderExists =
      existingReminders.some(
        reminder =>
          reminder.id === reminderId
      );

    let updatedReminders;

    if (reminderExists) {
      updatedReminders =
        existingReminders.map(
          reminder => {
            if (
              reminder.id ===
              reminderId
            ) {
              return {
                ...reminder,

                title:
                  `Take ${medicineData.medicine_name}`,

                description:
                  medicineData.instructions
                    ? medicineData.instructions
                    : medicineData.dosage
                    ? `Dosage: ${medicineData.dosage}`
                    : "Please take your prescribed medicine.",

                time:
                  medicineData.schedule_time,

                completed:
                  medicineData.status ===
                  "taken",

                alerted:
                  medicineData.status ===
                  "taken"
                    ? true
                    : false
              };
            }

            return reminder;
          }
        );
    } else {
      const newReminder = {
        id: reminderId,

        medicineId:
          medicineId,

        type:
          "medicine",

        title:
          `Take ${medicineData.medicine_name}`,

        description:
          medicineData.instructions
            ? medicineData.instructions
            : medicineData.dosage
            ? `Dosage: ${medicineData.dosage}`
            : "Please take your prescribed medicine.",

        time:
          medicineData.schedule_time,

        completed:
          medicineData.status ===
          "taken",

        alerted:
          false
      };

      updatedReminders = [
        ...existingReminders,
        newReminder
      ];
    }

    saveReminders(
      updatedReminders
    );
  };


  // ==================================================
  // DELETE MEDICINE REMINDER
  // ==================================================

  const deleteMedicineReminder = (
    medicineId
  ) => {
    const existingReminders =
      getStoredReminders();

    const reminderId =
      `medicine-${medicineId}`;

    const updatedReminders =
      existingReminders.filter(
        reminder =>
          reminder.id !==
          reminderId
      );

    saveReminders(
      updatedReminders
    );
  };


  // ==================================================
  // LOAD MEDICINES
  // ==================================================

  const loadMedicines =
    async () => {
      try {
        setLoading(true);

        const response =
          await fetch(
            `${API_BASE_URL}/medicines/${patientId}`
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail ||
              "Unable to load medicines"
          );
        }

        const loadedMedicines =
          data.medicines || [];

        setMedicines(
          loadedMedicines
        );

        // ==========================================
        // SYNC ALL MEDICINES WITH DASHBOARD REMINDERS
        // ==========================================

        loadedMedicines.forEach(
          medicine => {
            if (
              medicine.schedule_time
            ) {
              updateMedicineReminder(
                medicine._id,
                medicine
              );
            }
          }
        );

      } catch (error) {
        console.error(
          "Medicine loading error:",
          error
        );

        setMessage(
          error.message
        );

      } finally {
        setLoading(false);
      }
    };


  // ==================================================
  // INITIAL LOAD
  // ==================================================

  useEffect(() => {
    if (!patientId) {
      navigate("/");
      return;
    }

    loadMedicines();

    const interval =
      setInterval(
        loadMedicines,
        60000
      );

    return () =>
      clearInterval(interval);

  }, [
    patientId,
    navigate
  ]);


  // ==================================================
  // ADD MEDICINE
  // ==================================================

  const handleAddMedicine =
    async e => {
      e.preventDefault();

      if (
        !medicineName.trim()
      ) {
        setMessage(
          "Please enter the medicine name."
        );

        return;
      }

      if (!scheduleTime) {
        setMessage(
          "Please pick a reminder time."
        );

        return;
      }

      try {
        setAdding(true);

        setMessage("");

        const response =
          await fetch(
            `${API_BASE_URL}/medicines`,
            {
              method:
                "POST",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify({
                  patient_id:
                    patientId,

                  medicine_name:
                    medicineName.trim(),

                  dosage:
                    dosage.trim(),

                  schedule_time:
                    scheduleTime,

                  instructions:
                    instructions.trim()
                })
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail ||
              "Unable to add medicine"
          );
        }


        // ==========================================
        // CLEAR FORM
        // ==========================================

        setMedicineName("");

        setDosage("");

        setScheduleTime("");

        setInstructions("");


        // ==========================================
        // RELOAD + SYNC REMINDER
        // ==========================================

        await loadMedicines();


        setMessage(
          "Medicine added successfully! 💊 Reminder has been added to Dashboard. 🔔"
        );

      } catch (error) {
        console.error(
          "Medicine adding error:",
          error
        );

        setMessage(
          error.message
        );

      } finally {
        setAdding(false);
      }
    };


  // ==================================================
  // UPDATE MEDICINE STATUS
  // ==================================================

  const updateMedicineStatus =
    async (
      medicineId,
      currentStatus
    ) => {

      const newStatus =
        currentStatus === "taken"
          ? "pending"
          : "taken";

      try {
        setMessage("");

        const response =
          await fetch(
            `${API_BASE_URL}/medicines/${medicineId}/status`,
            {
              method:
                "PUT",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify({
                  status:
                    newStatus
                })
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail ||
              "Unable to update medicine"
          );
        }


        // ==========================================
        // UPDATE DASHBOARD REMINDER
        // ==========================================

        const medicine =
          medicines.find(
            item =>
              item._id ===
              medicineId
          );

        if (medicine) {
          updateMedicineReminder(
            medicineId,
            {
              ...medicine,
              status:
                newStatus
            }
          );
        }


        setMessage(
          newStatus === "taken"
            ? "Medicine marked as taken! ✅ Reminder completed."
            : "Medicine marked as pending. Reminder is active again. 🔔"
        );

        await loadMedicines();

      } catch (error) {
        console.error(
          "Medicine status update error:",
          error
        );

        setMessage(
          error.message
        );
      }
    };


  // ==================================================
  // DELETE MEDICINE
  // ==================================================

  const deleteMedicine =
    async medicineId => {

      const confirmDelete =
        window.confirm(
          "Are you sure you want to delete this medicine?"
        );

      if (!confirmDelete) {
        return;
      }

      try {
        setMessage("");

        const response =
          await fetch(
            `${API_BASE_URL}/medicines/${medicineId}`,
            {
              method:
                "DELETE"
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail ||
              "Unable to delete medicine"
          );
        }


        // DELETE DASHBOARD REMINDER

        deleteMedicineReminder(
          medicineId
        );


        setMessage(
          "Medicine and its reminder deleted successfully."
        );

        await loadMedicines();

      } catch (error) {
        console.error(
          "Medicine delete error:",
          error
        );

        setMessage(
          error.message
        );
      }
    };


  // ==================================================
  // LOADING SCREEN
  // ==================================================

  if (loading) {
    return (
      <div
        className="medicine-loading"
        style={{
          minHeight:
            "100vh",

          display:
            "flex",

          justifyContent:
            "center",

          alignItems:
            "center",

          fontFamily:
            "Arial, Helvetica, sans-serif",

          fontSize:
            "18px",

          color:
            "#365a5a",

          background:
            "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)"
        }}
      >
        Loading medicines...
      </div>
    );
  }


  // ==================================================
  // PAGE
  // ==================================================

  return (
    <div
      className="medicines-page"
      style={{
        minHeight:
          "100vh",

        background:
          "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",

        fontFamily:
          "Arial, Helvetica, sans-serif",

        padding:
          "25px",

        boxSizing:
          "border-box"
      }}
    >

      {/* NAVBAR */}

      <div
        className="medicines-nav"
        style={{
          maxWidth:
            "1100px",

          margin:
            "0 auto 25px auto",

          display:
            "flex",

          justifyContent:
            "space-between",

          alignItems:
            "center",

          gap:
            "15px",

          flexWrap:
            "wrap"
        }}
      >

        <div
          className="medicines-brand"
          onClick={() =>
            navigate(
              "/dashboard"
            )
          }
          style={{
            fontSize:
              "24px",

            fontWeight:
              "bold",

            color:
              "#2d5d5a",

            cursor:
              "pointer"
          }}
        >
          <BrandMark />
          MemoCare AI
        </div>


        <button
          className="medicines-back-button"
          onClick={() =>
            navigate(
              "/dashboard"
            )
          }
          style={{
            border:
              "none",

            background:
              "#ffffff",

            color:
              "#365a5a",

            padding:
              "12px 20px",

            borderRadius:
              "10px",

            cursor:
              "pointer",

            fontSize:
              "15px",

            fontWeight:
              "600",

            boxShadow:
              "0 4px 15px rgba(0,0,0,0.08)"
          }}
        >
          ← Dashboard
        </button>

      </div>


      {/* MAIN CONTAINER */}

      <div
        className="medicines-content"
        style={{
          maxWidth:
            "1100px",

          margin:
            "0 auto"
        }}
      >

        {/* HEADER */}

        <div
          className="medicines-hero"
          style={{
            background:
              "#ffffff",

            borderRadius:
              "20px",

            padding:
              "30px",

            marginBottom:
              "25px",

            textAlign:
              "center",

            boxShadow:
              "0 8px 30px rgba(0,0,0,0.08)"
          }}
        >

          <div
            className="medicines-eyebrow"
            style={{
              display:
                "inline-block",

              padding:
                "7px 15px",

              borderRadius:
                "20px",

              background:
                "#e8f4f2",

              color:
                "#2d746f",

              fontSize:
                "13px",

              fontWeight:
                "bold",

              letterSpacing:
                "1px",

              marginBottom:
                "12px"
            }}
          >
            MEDICINE MANAGEMENT
          </div>


          <h1
            style={{
              margin:
                "5px 0 10px 0",

              color:
                "#263640",

              fontSize:
                "32px"
            }}
          >
            <Icon name="medicine" size={30} />
            Medicines
          </h1>


          <p
            style={{
              margin:
                0,

              color:
                "#65727d",

              fontSize:
                "16px"
            }}
          >
            Add and manage daily medicines and reminders easily.
          </p>

        </div>


        {/* ADD MEDICINE FORM */}

        <div
          className="medicines-panel medicine-form-panel"
          style={{
            background:
              "#ffffff",

            borderRadius:
              "20px",

            padding:
              "30px",

            marginBottom:
              "25px",

            boxShadow:
              "0 8px 30px rgba(0,0,0,0.08)"
          }}
        >

          <h2
            className="medicines-panel-title"
            style={{
              marginTop:
                0,

              marginBottom:
                "25px",

              color:
                "#263640"
            }}
          >
            <Icon name="medicine" size={22} />
            Add medicine
          </h2>


          <form
            className="medicine-form"
            onSubmit={
              handleAddMedicine
            }
          >

            <div
              className="medicine-form-message"
              style={{
                display:
                  "grid",

                gridTemplateColumns:
                  "repeat(auto-fit, minmax(250px, 1fr))",

                gap:
                  "20px"
              }}
            >

              {/* MEDICINE NAME */}

              <div>

                <label
                  style={{
                    display:
                      "block",

                    marginBottom:
                      "8px",

                    fontWeight:
                      "600",

                    color:
                      "#36454f"
                  }}
                >
                  Medicine Name *
                </label>


                <input
                  type="text"
                  placeholder="Example: Metformin"
                  value={
                    medicineName
                  }
                  onChange={e =>
                    setMedicineName(
                      e.target.value
                    )
                  }
                  required
                  style={{
                    width:
                      "100%",

                    padding:
                      "14px",

                    borderRadius:
                      "10px",

                    border:
                      "1px solid #ccd6dc",

                    fontSize:
                      "15px",

                    boxSizing:
                      "border-box"
                  }}
                />

              </div>


              {/* DOSAGE */}

              <div>

                <label
                  style={{
                    display:
                      "block",

                    marginBottom:
                      "8px",

                    fontWeight:
                      "600",

                    color:
                      "#36454f"
                  }}
                >
                  Dosage
                </label>


                <input
                  type="text"
                  placeholder="Example: 500 mg"
                  value={
                    dosage
                  }
                  onChange={e =>
                    setDosage(
                      e.target.value
                    )
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "14px",

                    borderRadius:
                      "10px",

                    border:
                      "1px solid #ccd6dc",

                    fontSize:
                      "15px",

                    boxSizing:
                      "border-box"
                  }}
                />

              </div>


              {/* REMINDER TIME */}

              <div>

                <label
                  style={{
                    display:
                      "block",

                    marginBottom:
                      "8px",

                    fontWeight:
                      "600",

                    color:
                      "#36454f"
                  }}
                >
                  Reminder Time *
                </label>


                <input
                  type="time"
                  value={
                    scheduleTime
                  }
                  onChange={e =>
                    setScheduleTime(
                      e.target.value
                    )
                  }
                  required
                  style={{
                    width:
                      "100%",

                    padding:
                      "14px",

                    borderRadius:
                      "10px",

                    border:
                      "1px solid #ccd6dc",

                    fontSize:
                      "15px",

                    boxSizing:
                      "border-box"
                  }}
                />

              </div>


              {/* INSTRUCTIONS */}

              <div
                style={{
                  gridColumn:
                    "1 / -1"
                }}
              >

                <label
                  style={{
                    display:
                      "block",

                    marginBottom:
                      "8px",

                    fontWeight:
                      "600",

                    color:
                      "#36454f"
                  }}
                >
                  Instructions
                </label>


                <textarea
                  rows="4"
                  placeholder="Example: Take after food"
                  value={
                    instructions
                  }
                  onChange={e =>
                    setInstructions(
                      e.target.value
                    )
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "14px",

                    borderRadius:
                      "10px",

                    border:
                      "1px solid #ccd6dc",

                    fontSize:
                      "15px",

                    fontFamily:
                      "Arial, Helvetica, sans-serif",

                    boxSizing:
                      "border-box",

                    resize:
                      "vertical"
                  }}
                />

              </div>

            </div>


            {/* MESSAGE */}

            {message && (

              <div
                style={{
                  marginTop:
                    "20px",

                  padding:
                    "14px",

                  borderRadius:
                    "10px",

                  background:
                    "#eef7f5",

                  color:
                    "#24756f"
                }}
              >
                {message}
              </div>

            )}


            {/* BUTTON */}

            <div
              style={{
                marginTop:
                  "25px",

                display:
                  "flex",

                justifyContent:
                  "flex-end"
              }}
            >

              <button
                className="premium-button medicine-submit-button"
                type="submit"
                disabled={
                  adding
                }
                style={{
                  border:
                    "none",

                  background:
                    adding
                      ? "#9ab8b5"
                      : "#24756f",

                  color:
                    "#ffffff",

                  padding:
                    "14px 25px",

                  borderRadius:
                    "10px",

                  cursor:
                    adding
                      ? "not-allowed"
                      : "pointer",

                  fontSize:
                    "16px",

                  fontWeight:
                    "bold"
                }}
              >
                {
                  adding
                    ? "Adding..."
                    : "Add medicine"
                }
              </button>

            </div>

          </form>

        </div>


        {/* MEDICINES LIST */}

        <div
          className="medicines-panel medicine-list-panel"
          style={{
            background:
              "#ffffff",

            borderRadius:
              "20px",

            padding:
              "30px",

            boxShadow:
              "0 8px 30px rgba(0,0,0,0.08)"
          }}
        >

          <h2
            className="medicines-panel-title"
            style={{
              marginTop:
                0,

              color:
                "#263640"
            }}
          >
            <Icon name="medicine" size={22} />
            My medicines
          </h2>


          {medicines.length === 0 ? (

            <div
              className="medicine-empty-state"
              style={{
                textAlign:
                  "center",

                padding:
                  "40px 20px",

                color:
                  "#65727d"
              }}
            >

              <div
                className="medicine-empty-icon"
                style={{
                  fontSize:
                    "45px",

                  marginBottom:
                    "10px"
                }}
              >
                <Icon name="medicine" size={30} />
              </div>

              <p>
                No medicines added yet.
              </p>

            </div>

          ) : (

            <div
              className="medicine-grid"
              style={{
                display:
                  "grid",

                gridTemplateColumns:
                  "repeat(auto-fit, minmax(300px, 1fr))",

                gap:
                  "20px"
              }}
            >

              {medicines.map(
                medicine => (

                  <div
                    key={
                      medicine._id
                    }
                    className={`medicine-card${medicine.status === "taken" ? " is-taken" : ""}${medicine.overdue ? " is-overdue" : ""}`}
                    style={{
                      border:
                        medicine.overdue
                          ? "2px solid #e07a5f"
                          : "1px solid #e0e7e7",

                      borderRadius:
                        "16px",

                      padding:
                        "22px",

                      background:
                        medicine.status ===
                        "taken"
                          ? "#f1faf5"
                          : medicine.overdue
                          ? "#fff5f2"
                          : "#ffffff"
                    }}
                  >

                    {/* TITLE */}

                    <div
                      style={{
                        display:
                          "flex",

                        justifyContent:
                          "space-between",

                        alignItems:
                          "flex-start",

                        gap:
                          "10px",

                        marginBottom:
                          "10px"
                      }}
                    >

                      <h3
                        className="medicine-card-title"
                        style={{
                          margin:
                            0,

                          color:
                            "#263640",

                          fontSize:
                            "20px"
                        }}
                      >
                        <Icon name="medicine" size={19} /> {
                          medicine.medicine_name
                        }
                      </h3>


                      <span
                        className={`medicine-status${medicine.status === "taken" ? " is-taken" : ""}`}
                        style={{
                          padding:
                            "6px 10px",

                          borderRadius:
                            "20px",

                          fontSize:
                            "12px",

                          fontWeight:
                            "bold",

                          background:
                            medicine.status ===
                            "taken"
                              ? "#dff3e8"
                              : "#fff3d6",

                          color:
                            medicine.status ===
                            "taken"
                              ? "#26734d"
                              : "#9a6b00",

                          whiteSpace:
                            "nowrap"
                        }}
                      >
                        {
                          medicine.status === "taken"
                            ? <><Icon name="check" size={15} /> Taken</>
                            : <><Icon name="clock" size={15} /> Pending</>
                        }
                      </span>

                    </div>


                    {/* OVERDUE */}

                    {medicine.overdue && (

                      <div
                        className="medicine-overdue"
                        style={{
                          marginBottom:
                            "12px",

                          padding:
                            "8px 12px",

                          borderRadius:
                            "8px",

                          background:
                            "#ffe3da",

                          color:
                            "#b8441f",

                          fontSize:
                            "13px",

                          fontWeight:
                            "bold"
                        }}
                      >
                        ⚠ {
                          medicine.minutes_overdue
                        } min overdue
                      </div>

                    )}


                    {/* DETAILS */}

                    <div
                      className="medicine-details"
                      style={{
                        display:
                          "flex",

                        flexDirection:
                          "column",

                        gap:
                          "10px",

                        color:
                          "#58666e",

                        fontSize:
                          "15px",

                        lineHeight:
                          "1.5"
                      }}
                    >

                      <div>
                        <strong>
                          Dosage:
                        </strong>{" "}
                        {
                          medicine.dosage ||
                          "Not specified"
                        }
                      </div>


                      <div>
                        <strong>
                          🔔 Reminder Time:
                        </strong>{" "}
                        {
                          medicine.schedule_time ||
                          "Not specified"
                        }
                      </div>


                      <div>
                        <strong>
                          Instructions:
                        </strong>{" "}
                        {
                          medicine.instructions ||
                          "None"
                        }
                      </div>

                    </div>


                    {/* ACTIONS */}

                    <div
                      style={{
                        display:
                          "flex",

                        gap:
                          "10px",

                        marginTop:
                          "22px",

                        flexWrap:
                          "wrap"
                      }}
                    >

                      <button
                        className={`medicine-mark-button${medicine.status === "taken" ? " is-taken" : ""}`}
                        onClick={() =>
                          updateMedicineStatus(
                            medicine._id,
                            medicine.status
                          )
                        }
                        style={{
                          flex:
                            1,

                          minWidth:
                            "130px",

                          border:
                            "none",

                          background:
                            medicine.status ===
                            "taken"
                              ? "#6c8f8b"
                              : "#24756f",

                          color:
                            "#ffffff",

                          padding:
                            "12px",

                          borderRadius:
                            "9px",

                          cursor:
                            "pointer",

                          fontWeight:
                            "bold"
                        }}
                      >
                        {
                          medicine.status ===
                          "taken"
                            ? "Mark Pending"
                            : "✓ Mark Taken"
                        }
                      </button>


                      <button
                        className="medicine-delete-button"
                        onClick={() =>
                          deleteMedicine(
                            medicine._id
                          )
                        }
                        style={{
                          border:
                            "1px solid #e4b7b7",

                          background:
                            "#ffffff",

                          color:
                            "#c0392b",

                          padding:
                            "12px 16px",

                          borderRadius:
                            "9px",

                          cursor:
                            "pointer",

                          fontWeight:
                            "bold"
                        }}
                      >
                        Delete
                      </button>

                    </div>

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

export default Medicines;