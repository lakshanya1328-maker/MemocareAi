import { API_BASE_URL } from "../config";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";


const ASSISTANT_TIMEOUT_MS = 25000;

function getMemoryImageUrl(memory) {
  if (memory.image_url) return memory.image_url;
  if (memory.image_filename) {
    return `${API_BASE_URL}/uploads/memories/${memory.image_filename}`;
  }
  return "";
}

function AIAssistant() {
  const navigate = useNavigate();

  const [patientId] = useState(
    () => localStorage.getItem("memoCarePatientId") || ""
  );
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Hi! I can help with your memories, reminders, MemoCare, or general web questions."
    }
  ]);
  const [matchedMemories, setMatchedMemories] = useState([]);
  const [matchedReminders, setMatchedReminders] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [llmConsent, setLlmConsent] = useState(false);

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

  useEffect(() => {
    if (!patientId) {
      navigate("/");
    }
  }, [navigate, patientId]);

  const askAssistant = async (e) => {
    e.preventDefault();

    if (!question.trim()) {
      setMessage("Please enter a question.");
      return;
    }

    if (!patientId) {
      setMessage("Patient profile not found.");
      return;
    }

    const submittedQuestion = question.trim();
    const history = messages.slice(-6);
    setMessages((current) => [
      ...current,
      { role: "user", content: submittedQuestion }
    ]);

    try {
      setLoading(true);
      setMessage("");
      setMatchedMemories([]);
      setMatchedReminders([]);
      setSources([]);

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        ASSISTANT_TIMEOUT_MS
      );

      let response;
      let data;
      try {
        response = await fetch(
          `${API_BASE_URL}/ai-assistant`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            signal: controller.signal,
            body: JSON.stringify({
              patient_id: patientId,
              question: submittedQuestion,
              conversation_history: history,
              llm_consent: llmConsent
            })
          }
        );

        const responseText = await response.text();
        try {
          data = responseText ? JSON.parse(responseText) : {};
        } catch {
          data = {};
        }
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (!response.ok) {
        throw new Error(
          data.detail || `Assistant request failed (${response.status})`
        );
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.answer || "No answer received." }
      ]);

      setMatchedMemories(
        data.matched_memories || []
      );
      setMatchedReminders(data.matched_reminders || []);
      setSources(data.sources || []);

    } catch (error) {
      const errorMessage = error.name === "AbortError"
        ? "The assistant took too long to respond. Please try a shorter question."
        : error.message || "Unable to connect to the assistant.";
      setMessage(errorMessage);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: errorMessage }
      ]);
    } finally {
      setLoading(false);
      setQuestion("");
    }
  };

  const clearChat = () => {
    setMessages([
      {
        role: "assistant",
        content: "Chat cleared. What would you like to ask me?"
      }
    ]);
    setMatchedMemories([]);
    setMatchedReminders([]);
    setSources([]);
    setMessage("");
  };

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
      <div
        style={{
          maxWidth: "950px",
          margin: "0 auto"
        }}
      >
        <button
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
              marginBottom: "30px"
            }}
          >
            <div
              style={{
                fontSize: "55px",
                marginBottom: "10px"
              }}
            >
              <BrandMark className="brand-mark-large" />
            </div>

            <h1
              style={{
                margin: "0",
                color: "#203040",
                fontSize: "32px"
              }}
            >
              MemoCare AI Assistant
            </h1>

            <p
              style={{
                color: "#65727d",
                fontSize: "17px",
                marginTop: "12px"
              }}
            >
              Ask about your memories, reminders, medicines, or a question from the web.
            </p>
            <p
              style={{
                color: "#65727d",
                fontSize: "13px",
                lineHeight: 1.5,
                margin: "8px auto 12px",
                maxWidth: "650px"
              }}
            >
              General AI replies are sent to OpenAI with your question and recent chat messages.
              Saved MemoCare records are not sent. This assistant does not diagnose or replace
              urgent medical care.
            </p>
            <label
              style={{
                display: "inline-flex",
                alignItems: "flex-start",
                gap: "8px",
                color: "#526772",
                fontSize: "13px",
                lineHeight: 1.5,
                textAlign: "left"
              }}
            >
              <input
                type="checkbox"
                checked={llmConsent}
                onChange={(event) => setLlmConsent(event.target.checked)}
              />
              I agree to send general questions and recent chat messages to OpenAI. Explicit web
              searches may be sent to a web-search provider.
            </label>
            <button
              type="button"
              onClick={clearChat}
              style={{
                border: "none",
                background: "transparent",
                color: "#24756f",
                cursor: "pointer",
                textDecoration: "underline"
              }}
            >
              Clear chat
            </button>
          </div>

          <form onSubmit={askAssistant}>
            <div
              style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap"
              }}
            >
              <input
                type="text"
                value={question}
                onChange={(e) =>
                  setQuestion(e.target.value)
                }
                placeholder="Type a message..."
                style={{
                  flex: 1,
                  minWidth: "250px",
                  padding: "16px",
                  borderRadius: "10px",
                  border:
                    "1px solid #ccd6dc",
                  fontSize: "16px",
                  boxSizing: "border-box"
                }}
              />

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: "15px 28px",
                  border: "none",
                  borderRadius: "10px",
                  cursor: loading
                    ? "not-allowed"
                    : "pointer",
                  fontSize: "16px",
                  fontWeight: "bold",
                  background: "#24756f",
                  color: "white"
                }}
              >
                {loading
                  ? "Thinking..."
                  : "Ask AI ✨"}
              </button>
            </div>
          </form>

          <div
            style={{
              marginTop: "20px",
              display: "flex",
              gap: "10px",
              flexWrap: "wrap"
            }}
          >
            <button
              onClick={() =>
                setQuestion(
                  "What did I do recently?"
                )
              }
              style={{
                border: "none",
                padding: "10px 15px",
                borderRadius: "20px",
                cursor: "pointer",
                background: "#eef7f5",
                color: "#24756f"
              }}
            >
              What did I do recently?
            </button>

            <button
              onClick={() =>
                setQuestion(
                  "Who are the important people in my life?"
                )
              }
              style={{
                border: "none",
                padding: "10px 15px",
                borderRadius: "20px",
                cursor: "pointer",
                background: "#eef5ff",
                color: "#24756f"
              }}
            >
              Important people?
            </button>

            <button
              onClick={() =>
                setQuestion(
                  "What places have I visited?"
                )
              }
              style={{
                border: "none",
                padding: "10px 15px",
                borderRadius: "20px",
                cursor: "pointer",
                background: "#f7f0ff",
                color: "#24756f"
              }}
            >
              Places visited?
            </button>
          </div>

          {message && (
            <div
              style={{
                marginTop: "25px",
                padding: "15px",
                borderRadius: "10px",
                background: "#fff3f3",
                color: "#c0392b"
              }}
            >
              {message}
            </div>
          )}

          {messages.length > 0 && (
            <div
              style={{
                marginTop: "30px",
                display: "grid",
                gap: "12px",
                maxHeight: "360px",
                overflowY: "auto",
                padding: "8px"
              }}
            >
              {messages.map((chatMessage, index) => (
                <div
                  key={`${chatMessage.role}-${index}`}
                  style={{
                    justifySelf: chatMessage.role === "user" ? "end" : "start",
                    maxWidth: "80%",
                    padding: "14px 18px",
                    borderRadius: "16px",
                    background: chatMessage.role === "user" ? "#24756f" : "#eef7f5",
                    color: chatMessage.role === "user" ? "#ffffff" : "#263640",
                    fontSize: "17px",
                    lineHeight: "1.55",
                    whiteSpace: "pre-line"
                  }}
                >
                  {chatMessage.content}
                </div>
              ))}
              {loading && (
                <div
                  style={{
                    justifySelf: "start",
                    padding: "14px 18px",
                    borderRadius: "16px",
                    background: "#eef7f5",
                    color: "#65727d"
                  }}
                >
                  Thinking...
                </div>
              )}
            </div>
          )}

          {matchedMemories.length > 0 && (
            <div
              style={{
                marginTop: "25px"
              }}
            >
              <h2
                style={{
                  color: "#263640"
                }}
              >
                📸 Related Memories
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: "20px"
                }}
              >
                {matchedMemories.map(
                  (memory, index) => (
                    <div
                      key={
                        memory._id || index
                      }
                      style={{
                        background: "#ffffff",
                        borderRadius: "15px",
                        overflow: "hidden",
                        boxShadow:
                          "0 5px 18px rgba(0,0,0,0.08)"
                      }}
                    >
                      {getMemoryImageUrl(memory) && (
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
                            width: "100%",
                            height: "170px",
                            objectFit: "cover",
                            cursor: "zoom-in"
                          }}
                        />
                      )}

                      <div
                        style={{
                          padding: "18px"
                        }}
                      >
                        <h3
                          style={{
                            marginTop: "0",
                            color: "#263640"
                          }}
                        >
                          {memory.title}
                        </h3>

                        <p
                          style={{
                            color: "#65727d"
                          }}
                        >
                          {memory.description}
                        </p>

                        {memory.location && (
                          <p>
                            📍 {memory.location}
                          </p>
                        )}

                        {memory.event_date && (
                          <p>
                            📅 {memory.event_date}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {matchedReminders.length > 0 && (
            <div style={{ marginTop: "25px" }}>
              <h2 style={{ color: "#263640" }}>Your Reminders</h2>
              <div style={{ display: "grid", gap: "10px" }}>
                {matchedReminders.map((reminder, index) => (
                  <div
                    key={reminder._id || reminder.legacy_id || index}
                    style={{
                      padding: "15px 18px",
                      borderRadius: "12px",
                      background: "#fff8e8",
                      border: "1px solid #f0dfb4",
                      color: "#4f4430"
                    }}
                  >
                    <strong>
                      {reminder.title || reminder.name || reminder.medicine_name || "Reminder"}
                    </strong>
                    <div>
                      {reminder.time || reminder.schedule_time || "No time set"}
                      {reminder.status ? ` - ${reminder.status}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sources.length > 0 && (
            <div style={{ marginTop: "25px" }}>
              <h2 style={{ color: "#263640" }}>Web Source</h2>
              {sources.map((source, index) => (
                <a
                  key={source.url || index}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#24756f" }}
                >
                  {source.title || source.url}
                </a>
              ))}
            </div>
          )}
        </div>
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
    </div>
  );
}

export default AIAssistant;