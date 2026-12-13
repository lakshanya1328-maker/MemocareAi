import { useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import { API_BASE_URL } from "../config";

function VoiceAssistant() {
  const navigate = useNavigate();

  const [patientId] = useState(
    () => localStorage.getItem("memoCarePatientId") || ""
  );
  const [question, setQuestion] = useState("");
  const [transcript, setTranscript] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState(
    () => patientId ? "" : "Patient profile not found. Please login again."
  );
  const [llmConsent, setLlmConsent] = useState(false);

  const getVoiceFriendlyText = (text) => (
    text
      .replace(/MemoCare/gi, "Memo Care")
      .replace(/Memo Care AI/gi, "Memo Care A I")
      .replace(/Dashboard/gi, "டாஷ்போர்டு")
      .replace(/Memory Capture/gi, "மெமரி கேப்சர்")
      .replace(/Add Memory/gi, "ஆட் மெமரி")
      .replace(/Submit/gi, "சப்மிட்")
  );

  const getPreferredVoice = (language) => {
    const voices = window.speechSynthesis.getVoices();
    const languageCode = language === "Tamil" ? "ta" : "en-IN";
    return voices.find((voice) => voice.lang?.toLowerCase().startsWith(languageCode.toLowerCase()))
      || voices.find((voice) => voice.lang?.toLowerCase().startsWith(language === "Tamil" ? "en-in" : "en"));
  };

  const askVoiceAssistant = async (text) => {
    if (!text || !text.trim()) {
      setMessage("Please speak or type a question.");
      return;
    }

    if (!patientId) {
      setMessage("Patient profile not found.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      setAnswer("");

      const response = await fetch(
        `${API_BASE_URL}/voice-assistant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            patient_id: patientId,
            transcript: text.trim(),
            llm_consent: llmConsent
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to get voice assistant response"
        );
      }

      setTranscript(data.transcript || text);
      setAnswer(data.answer || "No answer received.");

      if ("speechSynthesis" in window && data.answer) {
        window.speechSynthesis.cancel();

        const speech = new SpeechSynthesisUtterance(
          getVoiceFriendlyText(data.answer)
        );

        speech.rate = 0.78;
        speech.pitch = 1.12;
        speech.volume = 0.82;
        speech.lang = data.language === "Tamil" ? "ta-IN" : "en-IN";
        speech.voice = getPreferredVoice(data.language);

        window.speechSynthesis.speak(speech);
      }

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    askVoiceAssistant(question);
  };

  const startListening = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage(
        "Voice recognition is not supported in this browser. Please type your question."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    setListening(true);
    setMessage("");

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;

      setQuestion(spokenText);
      setListening(false);

      askVoiceAssistant(spokenText);
    };

    recognition.onerror = () => {
      setListening(false);
      setMessage("Could not hear your voice. Please try again.");
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.start();
  };

  return (
    <div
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
        style={{
          maxWidth: "900px",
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
            boxShadow: "0 4px 15px rgba(0,0,0,0.08)"
          }}
        >
          ← Back to Dashboard
        </button>

        <div
          style={{
            background: "#ffffff",
            borderRadius: "20px",
            padding: "35px",
            boxShadow: "0 10px 35px rgba(0,0,0,0.10)"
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
              🎤
            </div>

            <h1
              style={{
                margin: "0",
                color: "#203040",
                fontSize: "32px"
              }}
            >
              Voice Assistant
            </h1>

            <p
              style={{
                color: "#65727d",
                fontSize: "17px"
              }}
            >
              Ask MemoCare anything about your memories using your voice.
            </p>
            <p
              style={{
                color: "#65727d",
                fontSize: "13px",
                lineHeight: 1.5,
                margin: "8px auto 0",
                maxWidth: "650px"
              }}
            >
              Voice transcription is handled by your browser. The transcript is sent to OpenAI
              for a general answer; saved MemoCare records are not sent. This is not medical advice.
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
              I agree to send the transcript to OpenAI for general questions. Explicit web
              searches may be sent to a web-search provider.
            </label>
          </div>

          <div
            style={{
              background: "#f1f7f6",
              padding: "20px",
              borderRadius: "15px",
              marginBottom: "25px",
              textAlign: "center"
            }}
          >
            <p
              style={{
                marginTop: "0",
                color: "#30404d",
                fontSize: "16px"
              }}
            >
              Click the microphone and speak your question
            </p>

            <button
              onClick={startListening}
              disabled={listening || loading}
              style={{
                width: "100px",
                height: "100px",
                borderRadius: "50%",
                border: "none",
                cursor: "pointer",
                fontSize: "38px",
                background: listening ? "#e74c3c" : "#24756f",
                color: "white",
                boxShadow: "0 6px 18px rgba(0,0,0,0.15)"
              }}
            >
              {listening ? "⏹" : "🎤"}
            </button>

            <p
              style={{
                marginBottom: "0",
                marginTop: "15px",
                color: listening ? "#e74c3c" : "#65727d",
                fontWeight: "bold"
              }}
            >
              {listening ? "Listening..." : "Tap to speak"}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              margin: "25px 0"
            }}
          >
            <div
              style={{
                flex: 1,
                height: "1px",
                background: "#dce3e6"
              }}
            />

            <span
              style={{
                color: "#7b8790"
              }}
            >
              OR TYPE YOUR QUESTION
            </span>

            <div
              style={{
                flex: 1,
                height: "1px",
                background: "#dce3e6"
              }}
            />
          </div>

          <form onSubmit={handleSubmit}>
            <div
              style={{
                display: "flex",
                gap: "12px"
              }}
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Example: What did I do at the temple?"
                style={{
                  flex: 1,
                  padding: "16px",
                  borderRadius: "10px",
                  border: "1px solid #ccd6dc",
                  fontSize: "16px"
                }}
              />

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: "15px 28px",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold",
                  background: "#24756f",
                  color: "white"
                }}
              >
                {loading ? "Thinking..." : "Send ➤"}
              </button>
            </div>
          </form>

          {message && (
            <div
              style={{
                marginTop: "20px",
                padding: "14px",
                borderRadius: "10px",
                background: "#fff3f3",
                color: "#c0392b"
              }}
            >
              {message}
            </div>
          )}

          {transcript && (
            <div
              style={{
                marginTop: "25px",
                padding: "20px",
                borderRadius: "15px",
                background: "#f7f9fa"
              }}
            >
              <h3
                style={{
                  marginTop: "0",
                  color: "#203040"
                }}
              >
                🗣 You asked
              </h3>

              <p
                style={{
                  marginBottom: "0",
                  fontSize: "17px"
                }}
              >
                {transcript}
              </p>
            </div>
          )}

          {answer && (
            <div
              style={{
                marginTop: "20px",
                padding: "25px",
                borderRadius: "15px",
                background:
                  "linear-gradient(135deg, #e9f8f5, #eef5ff)",
                border: "1px solid #d5ebe6"
              }}
            >
              <h3
                style={{
                  marginTop: "0",
                  color: "#24756f",
                  fontSize: "22px"
                }}
              >
                  <BrandMark className="brand-mark-heading" />
                  MemoCare AI
              </h3>

              <p
                style={{
                  marginBottom: "0",
                  color: "#263640",
                  fontSize: "18px",
                  lineHeight: "1.6"
                }}
              >
                {answer}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default VoiceAssistant;