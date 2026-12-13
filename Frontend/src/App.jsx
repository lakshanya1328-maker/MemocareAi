import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route
} from "react-router-dom";

const Home = lazy(() => import("./pages/Home"));
const MRIUpload = lazy(() => import("./pages/MRIUpload"));
const PredictionResult = lazy(() => import("./pages/PredictionResult"));
const DoctorFinder = lazy(() => import("./pages/DoctorFinder"));
const Registration = lazy(() => import("./pages/Registration"));
const PatientRegister = lazy(() => import("./pages/PatientRegister"));
const CaregiverRegister = lazy(() => import("./pages/CaregiverRegister"));
const PatientLogin = lazy(() => import("./pages/PatientLogin"));
const CaregiverLogin = lazy(() => import("./pages/CaregiverLogin"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const CaregiverDashboard = lazy(() => import("./pages/CaregiverDashboard"));
const CaregiverPatient = lazy(() => import("./pages/CaregiverPatient"));
const CaregiverAlerts = lazy(() => import("./pages/CaregiverAlerts"));
const UploadMemory = lazy(() => import("./pages/UploadMemory"));
const MemoryTimeline = lazy(() => import("./pages/MemoryTimeline"));
const MemoryGame = lazy(() => import("./pages/MemoryGame"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const VoiceAssistant = lazy(() => import("./pages/VoiceAssistant"));
const Medicines = lazy(() => import("./pages/Medicines"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const Profile = lazy(() => import("./pages/Profile"));


// ==========================================
// CSS
// ==========================================

import "./App.css";
import "./Premium.css";



function App() {

  return (

    <BrowserRouter>

      <Suspense
        fallback={
          <div
            role="status"
            style={{
              minHeight: "100vh",
              display: "grid",
              placeItems: "center",
              color: "#075d57"
            }}
          >
            Loading MemoCare...
          </div>
        }
      >
      <Routes>


        {/* ====================================== */}
        {/* HOME */}
        {/* ====================================== */}

        <Route
          path="/"
          element={<Home />}
        />


        {/* ====================================== */}
        {/* MRI */}
        {/* ====================================== */}

        <Route
          path="/upload-mri"
          element={<MRIUpload />}
        />

        <Route
          path="/prediction-result"
          element={<PredictionResult />}
        />

        <Route
          path="/find-doctor"
          element={<DoctorFinder />}
        />


        {/* ====================================== */}
        {/* REGISTRATION */}
        {/* ====================================== */}

        <Route
          path="/register"
          element={<Registration />}
        />

        <Route
          path="/register/patient"
          element={<PatientRegister />}
        />

        <Route
          path="/register/caregiver"
          element={<CaregiverRegister />}
        />


        {/* ====================================== */}
        {/* LOGIN */}
        {/* ====================================== */}

        <Route
          path="/login/patient"
          element={<PatientLogin />}
        />

        <Route
          path="/login/caregiver"
          element={<CaregiverLogin />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />


        {/* ====================================== */}
        {/* PATIENT DASHBOARD */}
        {/* ====================================== */}

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />


        {/* ====================================== */}
        {/* CAREGIVER DASHBOARD */}
        {/* ====================================== */}

        <Route
          path="/caregiver-dashboard"
          element={<CaregiverDashboard />}
        />


        {/* ====================================== */}
        {/* CAREGIVER PATIENT MANAGEMENT */}
        {/* ====================================== */}

        <Route
          path="/caregiver/patient/:patientId"
          element={<CaregiverPatient />}
        />


        {/* ====================================== */}
        {/* CAREGIVER ALERTS */}
        {/* ====================================== */}

        <Route
          path="/caregiver/alerts"
          element={<CaregiverAlerts />}
        />


        {/* ====================================== */}
        {/* MEMORY */}
        {/* ====================================== */}

        <Route
          path="/upload-memory"
          element={<UploadMemory />}
        />

        <Route
          path="/memories"
          element={<MemoryTimeline />}
        />

        <Route
          path="/memory-timeline"
          element={<MemoryTimeline />}
        />

        <Route
          path="/memory-game"
          element={<MemoryGame />}
        />


        {/* ====================================== */}
        {/* AI */}
        {/* ====================================== */}

        <Route
          path="/ai-assistant"
          element={<AIAssistant />}
        />

        <Route
          path="/voice-assistant"
          element={<VoiceAssistant />}
        />


        {/* ====================================== */}
        {/* HEALTH */}
        {/* ====================================== */}

        <Route
          path="/medicines"
          element={<Medicines />}
        />

        <Route
          path="/reports"
          element={<Reports />}
        />


        {/* ====================================== */}
        {/* PROFILE */}
        {/* ====================================== */}

        <Route
          path="/profile"
          element={<Profile />}
        />

        <Route
          path="/settings"
          element={<Settings />}
        />


        {/* ====================================== */}
        {/* FALLBACK */}
        {/* ====================================== */}

        <Route
          path="*"
          element={<Home />}
        />


      </Routes>
      </Suspense>

    </BrowserRouter>

  );

}


export default App;