import {
  useEffect,
  useState
} from "react";

import {
  useNavigate
} from "react-router-dom";
import BrandMark from "../BrandMark";

const API_BASE_URL = "http://127.0.0.1:8000";

function getMemoryImageUrl(memory) {
  if (memory.image_url) return memory.image_url;
  if (memory.image_filename) {
    return `${API_BASE_URL}/uploads/memories/${memory.image_filename}`;
  }
  return "";
}

function MemoryTimeline() {

  const navigate = useNavigate();

  const patientId = localStorage.getItem(
    "memoCarePatientId"
  );

  const [memories, setMemories] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [message, setMessage] =
    useState("");

  const [selectedImage, setSelectedImage] =
    useState(null);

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
  // LOAD MEMORIES
  // ==========================================

  useEffect(() => {

    if (!patientId) {

      navigate("/");
      return;

    }

    const loadMemories = async () => {

      try {

        setLoading(true);
        setMessage("");

        const response = await fetch(
          `http://127.0.0.1:8000/memories/${patientId}`
        );

        const data =
          await response.json();

        if (!response.ok) {

          throw new Error(
            data.detail ||
            "Unable to load memories"
          );

        }

        setMemories(
          data.memories || []
        );

      } catch (error) {

        console.error(error);

        setMessage(
          error.message ||
          "Unable to load memories"
        );

      } finally {

        setLoading(false);

      }

    };


    loadMemories();

  }, [patientId, navigate]);


  // ==========================================
  // PAGE
  // ==========================================

  return (

    <div className="upload-memory-page">


      {/* ======================================
          NAVBAR
      ====================================== */}

      <nav className="navbar">

        <div
          className="logo clickable"
          onClick={() =>
            navigate("/dashboard")
          }
        >
          <BrandMark />
          MemoCare AI
        </div>


        <div
          style={{
            display: "flex",
            gap: "12px",
            alignItems: "center"
          }}
        >

          <button
            className="secondary-button"
            onClick={() =>
              navigate("/dashboard")
            }
          >
            ← Dashboard
          </button>


          <button
            className="primary-button"
            onClick={() =>
              navigate("/upload-memory")
            }
          >
            + Add Memory
          </button>

        </div>

      </nav>



      {/* ======================================
          MAIN CONTENT
      ====================================== */}

      <main className="registration-container">


        {/* HEADER */}

        <div className="registration-header">

          <p className="tag">
            YOUR MEMORIES
          </p>


          <h1>
            Memory Timeline 🧠
          </h1>


          <p>
            Important moments from your
            day and your life.
          </p>

        </div>



        {/* ERROR MESSAGE */}

        {message && (

          <div
            className="registration-message"
            style={{
              marginBottom: "20px"
            }}
          >
            {message}
          </div>

        )}



        {/* LOADING */}

        {loading ? (

          <div
            className="form-section"
            style={{
              textAlign: "center",
              padding: "40px"
            }}
          >

            <h2>
              Loading memories...
            </h2>

          </div>


        ) : memories.length === 0 ? (

          <section
            className="form-section"
            style={{
              textAlign: "center",
              padding: "40px"
            }}
          >

            <div
              style={{
                fontSize: "50px",
                marginBottom: "15px"
              }}
            >
              📸
            </div>


            <h2>
              No Memories Yet
            </h2>


            <p>
              Upload your first memory
              to start your timeline.
            </p>


            <button
              className="primary-button"
              style={{
                marginTop: "15px"
              }}
              onClick={() =>
                navigate("/upload-memory")
              }
            >
              + Add Your First Memory
            </button>

          </section>


        ) : (

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "20px"
            }}
          >


            {memories.map((memory) => (

              <section
                key={memory._id}
                className="form-section"
                style={{
                  marginBottom: "0",
                  padding: "22px"
                }}
              >


                {/* MEMORY CARD */}

                <div
                  style={{
                    display: "flex",
                    gap: "25px",
                    alignItems: "flex-start",
                    flexWrap: "wrap"
                  }}
                >


                  {/* IMAGE */}

                  {getMemoryImageUrl(memory) && (

                    <div
                      style={{
                        flexShrink: 0
                      }}
                    >

                      <img
                        src={getMemoryImageUrl(memory)}
                        alt={memory.title}
                        onClick={() => setSelectedImage({
                          url: getMemoryImageUrl(memory),
                          title: memory.title
                        })}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                        style={{
                          width: "220px",
                          height: "160px",
                          objectFit: "cover",
                          borderRadius: "14px",
                          display: "block",
                          cursor: "zoom-in"
                        }}
                      />

                    </div>

                  )}



                  {/* MEMORY DETAILS */}

                  <div
                    style={{
                      flex: "1",
                      minWidth: "250px"
                    }}
                  >

                    <h2
                      style={{
                        marginTop: "0",
                        marginBottom: "12px"
                      }}
                    >
                      📌 {memory.title}
                    </h2>


                    {memory.description && (

                      <p
                        style={{
                          lineHeight: "1.6",
                          marginBottom: "18px"
                        }}
                      >
                        {memory.description}
                      </p>

                    )}



                    {/* MEMORY INFORMATION GRID */}

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(180px, 1fr))",
                        gap: "12px"
                      }}
                    >


                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          background: "#f7f9fc"
                        }}
                      >

                        <strong>
                          📅 Date
                        </strong>

                        <p
                          style={{
                            marginBottom: "0",
                            marginTop: "6px"
                          }}
                        >
                          {memory.event_date ||
                            "Not added"}
                        </p>

                      </div>



                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          background: "#f7f9fc"
                        }}
                      >

                        <strong>
                          🕒 Time
                        </strong>

                        <p
                          style={{
                            marginBottom: "0",
                            marginTop: "6px"
                          }}
                        >
                          {memory.event_time ||
                            "Not added"}
                        </p>

                      </div>



                      <div
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          background: "#f7f9fc"
                        }}
                      >

                        <strong>
                          📍 Location
                        </strong>

                        <p
                          style={{
                            marginBottom: "0",
                            marginTop: "6px"
                          }}
                        >
                          {memory.location ||
                            "Not added"}
                        </p>

                      </div>


                    </div>

                  </div>


                </div>

              </section>

            ))}


          </div>

        )}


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


export default MemoryTimeline;