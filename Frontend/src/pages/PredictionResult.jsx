import { useNavigate } from "react-router-dom";

function PredictionResult() {
  const navigate = useNavigate();

  // Get MRI prediction saved from MRIUpload.jsx
  const savedPrediction = localStorage.getItem(
    "memoCarePrediction"
  );

  let predictionData = null;

  try {
    predictionData = savedPrediction
      ? JSON.parse(savedPrediction)
      : null;
  } catch (error) {
    console.error(
      "Error reading MRI prediction:",
      error
    );
  }

  const prediction =
    predictionData?.prediction || "";

  const confidence =
    predictionData?.confidence ?? null;

  // Normalize prediction
  const normalizedPrediction = prediction
    .toLowerCase()
    .replace(/\s/g, "");

  const isModerate =
    normalizedPrediction === "moderatedemented";

  const isAllowed =
    normalizedPrediction === "nondemented" ||
    normalizedPrediction === "verymilddemented" ||
    normalizedPrediction === "milddemented";

  const handleContinue = () => {
    if (isAllowed) {
      navigate("/register/patient");
    }
  };

  const handleConsultDoctor = () => {
    alert(
      "Based on the MRI analysis, please consult a qualified neurologist or healthcare professional for further evaluation."
    );
  };

  const handleUploadAgain = () => {
    localStorage.removeItem(
      "memoCarePrediction"
    );

    navigate("/upload-mri");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f4f8f7",
        fontFamily: "Arial, Helvetica, sans-serif",
        padding: "20px",
        boxSizing: "border-box"
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "600px",
          background: "white",
          padding: "40px",
          borderRadius: "20px",
          boxShadow:
            "0 10px 35px rgba(0,0,0,0.08)",
          textAlign: "center"
        }}
      >
        {/* ICON */}

        <div
          style={{
            fontSize: "55px"
          }}
        >
          {isModerate ? "⚠️" : "🧠"}
        </div>

        {/* TITLE */}

        <h1
          style={{
            color: isModerate
              ? "#c0392b"
              : "#24756f",
            marginTop: "10px"
          }}
        >
          MRI Analysis Result
        </h1>

        {/* RESULT CARD */}

        <div
          style={{
            marginTop: "25px",
            padding: "25px",
            background: isModerate
              ? "#fff3f2"
              : "#f0faf7",
            borderRadius: "15px"
          }}
        >
          <p
            style={{
              color: "#6b7a82",
              marginBottom: "10px"
            }}
          >
            AI Prediction
          </p>

          <h2
            style={{
              color: isModerate
                ? "#c0392b"
                : "#24756f",
              margin: 0
            }}
          >
            {prediction ||
              "Prediction not available"}
          </h2>

          {confidence !== null && (
            <p
              style={{
                marginTop: "15px",
                color: "#56636c"
              }}
            >
              Confidence: {confidence}%
            </p>
          )}
        </div>

        {/* MODERATE DEMENTED */}

        {isModerate && (
          <div
            style={{
              marginTop: "30px"
            }}
          >
            <h2
              style={{
                color: "#c0392b"
              }}
            >
              Please Consult a Doctor
            </h2>

            <p
              style={{
                color: "#56636c",
                lineHeight: "1.7"
              }}
            >
              The MRI analysis indicates Moderate Dementia.
              Please consult a qualified neurologist or
              healthcare professional for further
              evaluation.
            </p>

            <button
              onClick={handleConsultDoctor}
              style={{
                marginTop: "20px",
                padding: "15px 25px",
                border: "none",
                borderRadius: "10px",
                background: "#c0392b",
                color: "white",
                fontSize: "16px",
                fontWeight: "bold",
                cursor: "pointer"
              }}
            >
              Consult a Doctor
            </button>

            <p
              style={{
                marginTop: "20px",
                color: "#777",
                fontSize: "13px"
              }}
            >
              Access to the MemoCare patient dashboard
              is currently unavailable for this result.
            </p>
          </div>
        )}

        {/* ALLOWED PREDICTIONS */}

        {isAllowed && (
          <div
            style={{
              marginTop: "30px"
            }}
          >
            <h2
              style={{
                color: "#24756f"
              }}
            >
              You Can Continue to MemoCare
            </h2>

            <p
              style={{
                color: "#56636c",
                lineHeight: "1.7"
              }}
            >
              MemoCare can provide memory support,
              reminders, familiar memories and caregiver
              assistance.
            </p>

            <button
              onClick={handleContinue}
              style={{
                marginTop: "20px",
                padding: "15px 30px",
                border: "none",
                borderRadius: "10px",
                background: "#24756f",
                color: "white",
                fontSize: "16px",
                fontWeight: "bold",
                cursor: "pointer"
              }}
            >
              Continue to Registration →
            </button>
          </div>
        )}

        {/* INVALID / UNKNOWN */}

        {!isAllowed && !isModerate && (
          <div
            style={{
              marginTop: "30px"
            }}
          >
            <p
              style={{
                color: "#c0392b",
                lineHeight: "1.6"
              }}
            >
              Unable to determine a valid prediction.
              Please upload the MRI image again.
            </p>

            <button
              onClick={handleUploadAgain}
              style={{
                marginTop: "15px",
                padding: "14px 25px",
                border: "none",
                borderRadius: "10px",
                background: "#24756f",
                color: "white",
                fontSize: "16px",
                cursor: "pointer"
              }}
            >
              Upload MRI Again
            </button>
          </div>
        )}

        {/* BACK */}

        <button
          onClick={() =>
            navigate("/upload-mri")
          }
          style={{
            marginTop: "30px",
            border: "none",
            background: "transparent",
            color: "#6b7a82",
            cursor: "pointer",
            fontSize: "14px"
          }}
        >
          ← Back to MRI Upload
        </button>
      </div>
    </div>
  );
}

export default PredictionResult;