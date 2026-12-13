import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import Icon from "../Icon";

const PREDICTION_LABELS = {
  MildDemented: "Mild dementia",
  ModerateDemented: "Moderate dementia",
  NonDemented: "Non-demented",
  VeryMildDemented: "Very mild dementia"
};

function readPrediction() {
  try {
    const savedPrediction =
      sessionStorage.getItem("memoCarePrediction") ||
      localStorage.getItem("memoCarePrediction");

    return savedPrediction ? JSON.parse(savedPrediction) : null;
  } catch (error) {
    console.error("Error reading MRI prediction:", error);
    return null;
  }
}

function PredictionResult() {
  const navigate = useNavigate();
  const predictionData = readPrediction();
  const prediction = predictionData?.prediction || "";
  const predictionLabel = PREDICTION_LABELS[prediction] || prediction;
  const confidence = predictionData?.confidence ?? null;

  const normalizedPrediction = prediction
    .toLowerCase()
    .replace(/\s/g, "");
  const isModerate = normalizedPrediction === "moderatedemented";
  const isAllowed = [
    "nondemented",
    "verymilddemented",
    "milddemented"
  ].includes(normalizedPrediction);

  const handleUploadAgain = () => {
    sessionStorage.removeItem("memoCarePrediction");
    localStorage.removeItem("memoCarePrediction");
    navigate("/upload-mri");
  };

  return (
    <div className="prediction-page">
      <nav className="navbar">
        <div className="logo clickable" onClick={() => navigate("/")}>
          <span className="logo-icon">
            <BrandMark />
          </span>
          <span>MemoCare AI</span>
        </div>
        <button
          type="button"
          className="secondary-button"
          onClick={() => navigate("/upload-mri")}
        >
          ← Back to MRI Upload
        </button>
      </nav>

      <main className="prediction-content">
        <header className="prediction-header">
          <p className="tag">AI MRI ANALYSIS</p>
          <h1>MRI Analysis Result</h1>
          <p>Review the model prediction and the image regions that influenced it.</p>
        </header>

        <section className={`prediction-summary${isModerate ? " is-alert" : ""}`}>
          <span className="prediction-icon" aria-hidden="true">
            <Icon name={isModerate ? "alert" : "memory"} size={30} />
          </span>
          <div className="prediction-summary-text">
            <p>AI prediction</p>
            <h2>{predictionLabel || "Prediction not available"}</h2>
          </div>
          {confidence !== null && (
            <p className="prediction-confidence">
              <strong>{confidence}%</strong>
              <span>model confidence</span>
            </p>
          )}
        </section>

        {predictionData?.original_image && predictionData?.gradcam_image ? (
          <section className="explainability-card" aria-labelledby="explanation-title">
            <div className="explainability-heading">
              <div>
                <p className="tag">EXPLAINABLE AI</p>
                <h2 id="explanation-title">What influenced this result?</h2>
              </div>
              <span className="heatmap-key">
                <span aria-hidden="true" />
                Higher model attention
              </span>
            </div>

            <div className="scan-comparison">
              <figure className="scan-figure">
                <img
                  src={predictionData.original_image}
                  alt="Original MRI scan analyzed by the model"
                />
                <figcaption>Original MRI scan</figcaption>
              </figure>
              <figure className="scan-figure">
                <img
                  src={predictionData.gradcam_image}
                  alt="Grad-CAM overlay highlighting regions that influenced the prediction"
                />
                <figcaption>Grad-CAM attention overlay</figcaption>
              </figure>
            </div>

            <p className="prediction-explanation">
              {predictionData.explanation ||
                "The colored regions show image areas that contributed most to the model's classification."}
            </p>
          </section>
        ) : (
          <section className="explainability-card explanation-unavailable" role="status">
            <h2>Scan explanation unavailable</h2>
            <p>Upload and analyze the MRI again to view its Grad-CAM visualization.</p>
          </section>
        )}

        <p className="prediction-disclaimer">
          This AI-assisted classification and heatmap are for informational
          purposes only. They are not a diagnosis or a substitute for review by
          a qualified healthcare professional.
        </p>

        {isModerate && (
          <section className="prediction-action is-alert">
            <h2>Please consult a doctor</h2>
            <p>
              This result should be reviewed by a qualified neurologist or
              healthcare professional.
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => navigate("/find-doctor")}
            >
              Consult a Doctor
            </button>
            <p className="prediction-footnote">
              Access to the MemoCare patient dashboard is currently unavailable
              for this result.
            </p>
          </section>
        )}

        {isAllowed && (
          <section className="prediction-action">
            <h2>You can continue to MemoCare</h2>
            <p>
              MemoCare can provide memory support, reminders, familiar memories,
              and caregiver assistance.
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => navigate("/register/patient")}
            >
              Continue to Registration →
            </button>
          </section>
        )}

        {!isAllowed && !isModerate && (
          <section className="prediction-action">
            <p>Unable to determine a valid prediction. Please upload the MRI again.</p>
            <button
              type="button"
              className="primary-button"
              onClick={handleUploadAgain}
            >
              Upload MRI Again
            </button>
          </section>
        )}

        <button
          type="button"
          className="prediction-back-link"
          onClick={() => navigate("/upload-mri")}
        >
          ← Back to MRI Upload
        </button>
      </main>
    </div>
  );
}

export default PredictionResult;
