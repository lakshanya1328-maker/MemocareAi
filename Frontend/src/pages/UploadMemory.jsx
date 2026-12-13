import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function MemoryCapture() {
  const navigate = useNavigate();

  const [patientId, setPatientId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [location, setLocation] = useState("");
  const [file, setFile] = useState(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = localStorage.getItem("memoCarePatientId");

    if (!id) {
      navigate("/");
      return;
    }

    setPatientId(id);
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!file) {
      setMessage("Please select a memory photo.");
      return;
    }

    if (!title.trim()) {
      setMessage("Please enter a memory title.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const formData = new FormData();

      formData.append("patient_id", patientId);
      formData.append("title", title);
      formData.append("description", description);
      formData.append("event_date", eventDate);
      formData.append("event_time", eventTime);
      formData.append("location", location);
      formData.append("file", file);

      const response = await fetch(
        `${API_BASE_URL}/memories/upload`,
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to save memory"
        );
      }

      setMessage("Memory saved successfully ❤️");

      setTitle("");
      setDescription("");
      setEventDate("");
      setEventTime("");
      setLocation("");
      setFile(null);

      const fileInput = document.getElementById("memory-file");

      if (fileInput) {
        fileInput.value = "";
      }

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="upload-memory-page"
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",
        padding: "30px",
        fontFamily: "Arial, Helvetica, sans-serif",
        boxSizing: "border-box"
      }}
    >

      <div
        className="upload-memory-content"
        style={{
          maxWidth: "900px",
          margin: "0 auto"
        }}
      >

        {/* Back Button */}

        <button
          className="upload-memory-back-button"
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


        {/* Main Card */}

        <div
          className="upload-memory-panel"
          style={{
            background: "#ffffff",
            borderRadius: "20px",
            padding: "40px",
            boxShadow:
              "0 10px 35px rgba(0,0,0,0.10)"
          }}
        >

          {/* Header */}

          <div className="upload-memory-header">

            <div className="upload-memory-icon" aria-hidden="true">
              <Icon name="upload" size={30} />
            </div>

            <h1
              className="upload-memory-title"
              style={{
                margin: "0",
                color: "#263640",
                fontSize: "32px"
              }}
            >
              Upload Today's Memory
            </h1>

            <p
              style={{
                color: "#65727d",
                fontSize: "17px",
                marginTop: "12px",
                marginBottom: "0"
              }}
            >
              Save important moments so MemoCare can help
              you remember them later.
            </p>

          </div>


          {/* Form */}

          <form
            className="upload-memory-form"
            onSubmit={handleSubmit}
            style={{
              maxWidth: "650px",
              margin: "0 auto"
            }}
          >

            {/* Photo */}

            <div
              className="upload-memory-field upload-memory-file-field"
              style={{
                marginBottom: "25px"
              }}
            >

              <label
                style={{
                  display: "block",
                  fontSize: "17px",
                  fontWeight: "bold",
                  color: "#263640",
                  marginBottom: "10px"
                }}
              >
                <Icon name="upload" size={17} /> Memory photo
              </label>

              <input
                className="upload-memory-file"
                id="memory-file"
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                onChange={(e) =>
                  setFile(e.target.files[0])
                }
                style={{
                  width: "100%",
                  padding: "12px",
                  border: "1px solid #ccd6dc",
                  borderRadius: "10px",
                  boxSizing: "border-box",
                  background: "#f9fbfc"
                }}
              />

            </div>


            {/* Memory Title */}

            <div
              className="upload-memory-field"
              style={{
                marginBottom: "25px"
              }}
            >

              <label
                style={{
                  display: "block",
                  fontSize: "17px",
                  fontWeight: "bold",
                  color: "#263640",
                  marginBottom: "10px"
                }}
              >
                <Icon name="memory" size={17} /> Memory title
              </label>

              <input
                type="text"
                value={title}
                onChange={(e) =>
                  setTitle(e.target.value)
                }
                placeholder="Example: Temple Visit"
                style={{
                  width: "100%",
                  padding: "15px",
                  borderRadius: "10px",
                  border: "1px solid #ccd6dc",
                  fontSize: "16px",
                  boxSizing: "border-box"
                }}
              />

            </div>


            {/* Description */}

            <div
              className="upload-memory-field"
              style={{
                marginBottom: "25px"
              }}
            >

              <label
                style={{
                  display: "block",
                  fontSize: "17px",
                  fontWeight: "bold",
                  color: "#263640",
                  marginBottom: "10px"
                }}
              >
                <Icon name="report" size={17} /> Description
              </label>

              <textarea
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value)
                }
                placeholder="Example: Visited the temple with my daughter..."
                rows="5"
                style={{
                  width: "100%",
                  padding: "15px",
                  borderRadius: "10px",
                  border: "1px solid #ccd6dc",
                  fontSize: "16px",
                  fontFamily:
                    "Arial, Helvetica, sans-serif",
                  resize: "vertical",
                  boxSizing: "border-box"
                }}
              />

            </div>


            {/* Date and Time */}

            <div
              className="upload-memory-date-grid"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(250px, 1fr))",
                gap: "20px",
                marginBottom: "25px"
              }}
            >

              <div>

                <label
                  style={{
                    display: "block",
                    fontSize: "17px",
                    fontWeight: "bold",
                    color: "#263640",
                    marginBottom: "10px"
                  }}
                >
                  <Icon name="routine" size={17} /> Date
                </label>

                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) =>
                    setEventDate(e.target.value)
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
                />

              </div>


              <div>

                <label
                  style={{
                    display: "block",
                    fontSize: "17px",
                    fontWeight: "bold",
                    color: "#263640",
                    marginBottom: "10px"
                  }}
                >
                  <Icon name="clock" size={17} /> Time
                </label>

                <input
                  type="time"
                  value={eventTime}
                  onChange={(e) =>
                    setEventTime(e.target.value)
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
                />

              </div>

            </div>


            {/* Location */}

            <div
              className="upload-memory-field"
              style={{
                marginBottom: "30px"
              }}
            >

              <label
                style={{
                  display: "block",
                  fontSize: "17px",
                  fontWeight: "bold",
                  color: "#263640",
                  marginBottom: "10px"
                }}
              >
                <Icon name="location" size={17} /> Location
              </label>

              <input
                type="text"
                value={location}
                onChange={(e) =>
                  setLocation(e.target.value)
                }
                placeholder="Example: Meenakshi Temple"
                style={{
                  width: "100%",
                  padding: "15px",
                  borderRadius: "10px",
                  border:
                    "1px solid #ccd6dc",
                  fontSize: "16px",
                  boxSizing: "border-box"
                }}
              />

            </div>


            {/* Save Button */}

            <button
              className="premium-button upload-memory-submit"
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: "16px",
                border: "none",
                borderRadius: "12px",
                cursor:
                  loading
                    ? "not-allowed"
                    : "pointer",
                fontSize: "17px",
                fontWeight: "bold",
                background: "#24756f",
                color: "#ffffff",
                boxShadow:
                  "0 5px 15px rgba(36,117,111,0.25)"
              }}
            >
              {loading
                ? "Saving Memory..."
                : "Save Memory →"}
            </button>


            {/* Message */}

            {message && (

              <div
                style={{
                  marginTop: "20px",
                  padding: "15px",
                  borderRadius: "10px",
                  background:
                    message.includes("success")
                      ? "#e8f7f0"
                      : "#fff3f3",
                  color:
                    message.includes("success")
                      ? "#24756f"
                      : "#c0392b",
                  textAlign: "center"
                }}
              >
                {message}
              </div>

            )}

          </form>

        </div>

      </div>

    </div>
  );
}

export default MemoryCapture;