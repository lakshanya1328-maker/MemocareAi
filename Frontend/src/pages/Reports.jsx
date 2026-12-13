import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import Icon from "../Icon";

function Reports() {
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const downloadPdfReport = () => {
    const patientId = localStorage.getItem("memoCarePatientId");
    if (patientId) {
      window.open(
        `${API_BASE_URL}/reports/${patientId}/pdf`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  };

  useEffect(() => {
    const patientId = localStorage.getItem("memoCarePatientId");

    if (!patientId) {
      navigate("/");
      return;
    }

    const loadReport = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/reports/${patientId}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || "Unable to load report"
          );
        }

        setReport(data.report);

      } catch (error) {
        setMessage(error.message);

      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, [navigate]);

  if (loading) {
    return (
      <div className="reports-loading" style={styles.loading}>
        Loading your health report...
      </div>
    );
  }

  return (
    <div className="reports-page" style={styles.page}>

      <div className="reports-content" style={styles.container}>

        <button
          className="reports-back-button"
          onClick={() => navigate("/dashboard")}
          style={styles.backButton}
        >
          ← Back to Dashboard
        </button>

        <div className="reports-hero" style={styles.header}>
          <div className="reports-hero-icon" style={styles.icon}>
            <Icon name="report" size={30} />
          </div>

          <h1 style={styles.title}>
            MemoCare Report
          </h1>

          <p style={styles.subtitle}>
            Your weekly activity report for doctor discussion
          </p>
          <button className="premium-button reports-download-button" onClick={downloadPdfReport} style={styles.downloadButton}>
            <Icon name="upload" size={18} />
            Download Doctor PDF
          </button>
        </div>

        {message && (
          <div style={styles.error}>
            {message}
          </div>
        )}

        {report && (
          <>
            <div className="reports-stat-grid" style={styles.grid}>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="memory" size={22} /></div>
                <p style={styles.cardLabel}>
                  Total Memories
                </p>
                <h2 style={styles.cardValue}>
                  {report.total_memories}
                </h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="routine" size={22} /></div>
                <p style={styles.cardLabel}>Active Days This Week</p>
                <h2 style={styles.cardValue}>{report.active_days ?? 0}</h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="game" size={22} /></div>
                <p style={styles.cardLabel}>Memory Games This Week</p>
                <h2 style={styles.cardValue}>{report.game_sessions ?? 0}</h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="check" size={22} /></div>
                <p style={styles.cardLabel}>Games Completed</p>
                <h2 style={styles.cardValue}>{report.games_completed ?? 0}</h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="memory" size={22} /></div>
                <p style={styles.cardLabel}>Memories This Week</p>
                <h2 style={styles.cardValue}>{report.memories_this_week ?? 0}</h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="medicine" size={22} /></div>
                <p style={styles.cardLabel}>
                  Total Medicines
                </p>
                <h2 style={styles.cardValue}>
                  {report.total_medicines}
                </h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="check" size={22} /></div>
                <p style={styles.cardLabel}>
                  Medicines Taken
                </p>
                <h2 style={styles.cardValue}>
                  {report.taken_medicines}
                </h2>
              </div>

              <div className="reports-stat-card" style={styles.card}>
                <div className="reports-stat-icon" style={styles.cardIcon}><Icon name="clock" size={22} /></div>
                <p style={styles.cardLabel}>
                  Pending Medicines
                </p>
                <h2 style={styles.cardValue}>
                  {report.pending_medicines}
                </h2>
              </div>

            </div>

            <div className="reports-memory-score" style={styles.memoryScoreCard}>

              <div>
                <h2 style={styles.scoreTitle}>
                  <Icon name="memory" size={21} /> Memory Activity Score
                </h2>

                <p style={styles.scoreText}>
                  Based on your saved memories
                </p>
              </div>

              <div className="reports-score-circle" style={styles.scoreCircle}>
                {report.memory_score}
              </div>

            </div>

            <div className="reports-summary-card" style={styles.summaryCard}>

              <h2 style={styles.summaryTitle}>
                <Icon name="report" size={20} /> Summary
              </h2>

              <p style={styles.summaryText}>
                You currently have{" "}
                <strong>
                  {report.total_memories}
                </strong>{" "}
                saved memories and{" "}
                <strong>
                  {report.total_medicines}
                </strong>{" "}
                medicines recorded.
              </p>

              <p style={styles.summaryText}>
                This week, the app recorded <strong>{report.active_days ?? 0}</strong> active day(s), <strong>{report.memories_this_week ?? 0}</strong> new memories, and <strong>{report.game_sessions ?? 0}</strong> memory-game session(s).
              </p>

              <p className="reports-disclaimer" style={styles.disclaimer}>
                This report summarizes app activity only. It is not a diagnosis and should be reviewed with a qualified doctor.
              </p>

              <p style={styles.summaryText}>
                <strong>
                  {report.taken_medicines}
                </strong>{" "}
                medicine(s) have been marked as taken and{" "}
                <strong>
                  {report.pending_medicines}
                </strong>{" "}
                are still pending.
              </p>

            </div>

            <p style={styles.generated}>
              Report generated:{" "}
              {report.generated_at
                ? new Date(
                    report.generated_at
                  ).toLocaleString()
                : "Now"}
            </p>
          </>
        )}

      </div>

    </div>
  );
}

const styles = {

  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f4f8ff 0%, #eef7f5 100%)",
    padding: "30px",
    fontFamily:
      "Arial, Helvetica, sans-serif",
    boxSizing: "border-box"
  },

  container: {
    maxWidth: "1000px",
    margin: "0 auto"
  },

  loading: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontSize: "20px"
  },

  backButton: {
    border: "none",
    background: "#ffffff",
    padding: "12px 20px",
    borderRadius: "10px",
    cursor: "pointer",
    fontSize: "16px",
    marginBottom: "25px",
    boxShadow:
      "0 4px 15px rgba(0,0,0,0.08)"
  },

  header: {
    textAlign: "center",
    marginBottom: "35px"
  },

  icon: {
    fontSize: "55px",
    marginBottom: "10px"
  },

  title: {
    margin: "0",
    color: "#203040",
    fontSize: "34px"
  },

  subtitle: {
    color: "#65727d",
    fontSize: "17px"
  },

  grid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "20px",
    marginBottom: "25px"
  },

  card: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "25px",
    textAlign: "center",
    boxShadow:
      "0 8px 25px rgba(0,0,0,0.08)"
  },

  cardIcon: {
    fontSize: "35px",
    marginBottom: "10px"
  },

  cardLabel: {
    color: "#6b7780",
    margin: "0"
  },

  cardValue: {
    color: "#24756f",
    fontSize: "34px",
    margin: "10px 0 0"
  },

  memoryScoreCard: {
    background:
      "linear-gradient(135deg, #e9f8f5, #eef5ff)",
    borderRadius: "20px",
    padding: "30px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "25px",
    border:
      "1px solid #d5ebe6"
  },

  scoreTitle: {
    color: "#203040",
    margin: "0"
  },

  scoreText: {
    color: "#65727d",
    marginBottom: "0"
  },

  scoreCircle: {
    width: "100px",
    height: "100px",
    borderRadius: "50%",
    background: "#24756f",
    color: "white",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontSize: "32px",
    fontWeight: "bold"
  },

  summaryCard: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "30px",
    boxShadow:
      "0 8px 25px rgba(0,0,0,0.08)"
  },

  summaryTitle: {
    color: "#203040",
    marginTop: "0"
  },

  summaryText: {
    color: "#53616b",
    fontSize: "17px",
    lineHeight: "1.7"
  },

  generated: {
    textAlign: "center",
    color: "#7b8790",
    marginTop: "25px"
  },

  error: {
    padding: "15px",
    background: "#fff3f3",
    color: "#c0392b",
    borderRadius: "10px",
    marginBottom: "20px"
  }

  ,downloadButton: {
    border: "none",
    borderRadius: "10px",
    padding: "13px 20px",
    background: "#24756f",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: "10px"
  },

  disclaimer: {
    background: "#fff8e8",
    color: "#80652a",
    padding: "14px",
    borderRadius: "10px",
    lineHeight: "1.5"
  }

};

export default Reports;