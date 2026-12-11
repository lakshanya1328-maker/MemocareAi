import {
  BrowserRouter,
  Routes,
  Route
} from "react-router-dom";


// ==========================================
// IMPORT PAGES
// ==========================================

import Home from "./pages/Home";


// ==========================================
// MRI
// ==========================================

import MRIUpload from "./pages/MRIUpload";
import PredictionResult from "./pages/PredictionResult";
import DoctorFinder from "./pages/DoctorFinder";


// ==========================================
// REGISTRATION
// ==========================================

import Registration from "./pages/Registration";

import PatientRegister from "./pages/PatientRegister";
import CaregiverRegister from "./pages/CaregiverRegister";


// ==========================================
// LOGIN
// ==========================================

import PatientLogin from "./pages/PatientLogin";
import CaregiverLogin from "./pages/CaregiverLogin";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";


// ==========================================
// DASHBOARDS
// ==========================================

import Dashboard from "./pages/Dashboard";
import CaregiverDashboard from "./pages/CaregiverDashboard";


// ==========================================
// CAREGIVER EXTRA PAGES
// ==========================================

import CaregiverPatient from "./pages/CaregiverPatient";
import CaregiverAlerts from "./pages/CaregiverAlerts";


// ==========================================
// MEMORY
// ==========================================

import UploadMemory from "./pages/UploadMemory";

import MemoryTimeline from "./pages/MemoryTimeline";

import MemoryGame from "./pages/MemoryGame";


// ==========================================
// AI
// ==========================================

import AIAssistant from "./pages/AIAssistant";

import VoiceAssistant from "./pages/VoiceAssistant";


// ==========================================
// HEALTH
// ==========================================

import Medicines from "./pages/Medicines";

import Reports from "./pages/Reports";


// ==========================================
// PROFILE
// ==========================================

import Settings from "./pages/Settings";

import Profile from "./pages/Profile";


// ==========================================
// CSS
// ==========================================

import "./App.css";
import "./Premium.css";



function App() {

  return (

    <BrowserRouter>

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

    </BrowserRouter>

  );

}


export default App;