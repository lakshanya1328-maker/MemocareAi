import { API_BASE_URL } from "../config";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";
import Icon from "../Icon";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function MRIUpload() {
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const handleFileChange = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setError("Please upload a PNG or JPG image.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Please choose an MRI image smaller than 10 MB.");
      return;
    }

    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    setError("");
  };

  const handlePrediction = async () => {
    if (!selectedFile) {
      setError("Please select an MRI image first.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const formData = new FormData();

      formData.append(
        "file",
        selectedFile
      );

      const response = await fetch(`${API_BASE_URL}/predict-mri`, {
        method: "POST",
        body: formData
      });

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json()
        : null;

      if (!response.ok) {
        throw new Error(data?.detail || "MRI prediction failed.");
      }

      if (!data?.prediction) {
        throw new Error("The MRI service returned an incomplete result.");
      }

      sessionStorage.setItem("memoCarePrediction", JSON.stringify(data));
      localStorage.removeItem("memoCarePrediction");

      navigate("/prediction-result");

    } catch (err) {
      const message = err instanceof TypeError
        ? "Unable to reach the MRI service. Please start the backend and try again."
        : err.message || "Something went wrong while analyzing the MRI.";
      setError(message);

    } finally {

      setLoading(false);

    }
  };

  const handleChangeImage = () => {
    setSelectedFile(null);
    setPreview(null);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="upload-page">

      {/* NAVBAR */}

      <nav className="navbar">

        <div
          className="logo clickable"
          onClick={() => navigate("/")}
        >
          <span className="logo-icon">
            <BrandMark />
          </span>

          <span>
            MemoCare AI
          </span>
        </div>

        <button
          className="secondary-button"
          onClick={() => navigate("/")}
        >
          ← Back Home
        </button>

      </nav>


      {/* MAIN */}

      <main className="upload-container">

        <div className="upload-header">

          <p className="tag">
            AI MRI ANALYSIS
          </p>

          <h1>
            Upload MRI Scan
          </h1>

          <p>
            Upload an MRI image for AI-assisted classification
            and personalized memory support.
          </p>

        </div>


        {/* UPLOAD CARD */}

        <div className="upload-card">

          {!preview ? (

            <label className="file-upload">

              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={handleFileChange}
              />

              <div className="upload-icon">
                <Icon name="upload" size={30} />
              </div>

              <h3>
                Upload MRI Image
              </h3>

              <p>
                PNG or JPG format, up to 10 MB
              </p>

              <span className="upload-button">
                Choose File
              </span>

            </label>

          ) : (

            <div className="preview-section">

              <img
                src={preview}
                alt="MRI Preview"
                className="mri-preview"
              />

              <p>
                <strong>
                  Selected:
                </strong>{" "}
                {selectedFile.name}
              </p>

              <button
                type="button"
                className="secondary-button"
                onClick={handleChangeImage}
              >
                Change Image
              </button>

            </div>

          )}


          {/* ERROR */}

          {error && (

            <p className="error-message">
              {error}
            </p>

          )}


          {/* ANALYZE */}

          <button
            type="button"
            className="primary-button analyze-button"
            onClick={handlePrediction}
            disabled={loading}
          >
            {loading
              ? "Analyzing MRI..."
              : <><BrandMark className="brand-mark-button" /> Analyze MRI with AI</>
            }
          </button>

        </div>


        {/* MEDICAL NOTE */}

        <p className="medical-note">

          ⚠️ MemoCare AI provides AI-assisted classification
          and is not a replacement for professional medical
          diagnosis.

        </p>

      </main>

    </div>
  );
}

export default MRIUpload;