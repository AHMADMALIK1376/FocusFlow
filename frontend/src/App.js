// src/App.js
import React, { useState, lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";

// ==============================================
// ERROR BOUNDARY
// ==============================================
import ErrorBoundary from "./components/common/ErrorBoundary";
import ErrorBoundaryRoute from "./components/common/ErrorBoundaryRoute";
import ConnectionGate from "./components/errors/ConnectionGate";
import CookieBanner from "./components/consent/CookieBanner";

// ==============================================
// LOADING COMPONENT
// ==============================================
import { LoadingSpinner } from "./components/common/LoadingSpinner";

// ==============================================
// ALWAYS LOADED IMMEDIATELY
// ==============================================
import Splash from "./components/layout/Splash";
import { UserProvider } from "./components/auth/UserContext";
import { AppProvider } from "./components/context/AppContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import GuestOnly from "./components/auth/GuestOnly";
import RequireOnboarding from "./components/auth/RequireOnboarding";
import Layout from "./components/layout/Layout";
import FeatureRoute from "./components/common/FeatureRoute";
import { ThemeProvider } from "./theme/ThemeProvider";
import { PreferencesProvider } from "./preferences/PreferencesProvider";
import ThemeApplier from "./preferences/ThemeApplier";
import { ToastProvider } from "./components/ui/Toast";

// ==============================================
// AUTH PAGES (Load immediately)
// ==============================================
import AuthPage from "./Pages/Authpage";
import LoginForm from "./components/auth/LoginForm";
import RegisterForm from "./components/auth/RegisterForm";
import VerifyForm from "./components/auth/VerifyForm";
import ForgotPasswordForm from "./components/auth/ForgotPasswordForm";
import ResetPasswordVerify from "./components/auth/ResetPasswordVerify";
import ResetPassword from "./components/auth/ResetPassword";

// ==============================================
// PROTECTED PAGES (Lazy loaded - only after login)
// ==============================================
const Home = lazy(() => import("./Pages/Home"));
const TimetablePage = lazy(() => import("./Pages/DailyRoutine"));
const RoutineView = lazy(() => import("./components/routine/RoutineView"));
const FocusModePage = lazy(() => import("./Pages/FocusModePage"));
const AttendanceSkylinePage = lazy(() => import("./Pages/AttendanceSkylinePage"));
const OnboardingPage = lazy(() => import("./Pages/OnboardingPage"));
const PrivacyPage = lazy(() => import("./Pages/PrivacyPage"));
const SettingsPage = lazy(() => import("./Pages/SettingsPage"));

// ======================================================
// 10 NEW FEATURE PAGES (Lazy loaded)
// ======================================================
const NotificationsPage = lazy(() => import("./Pages/NotificationsPage"));
const NotesPage = lazy(() => import("./Pages/NotesPage"));
const GoalsPage = lazy(() => import("./Pages/GoalsPage"));
const HabitsPage = lazy(() => import("./Pages/HabitsPage"));
const KanbanPage = lazy(() => import("./Pages/KanbanPage"));
const TimeTrackPage = lazy(() => import("./Pages/TimeTrackPage"));
const FinancePage = lazy(() => import("./Pages/FinancePage"));
const SubjectsPage = lazy(() => import("./Pages/SubjectsPage"));
const SubjectHubPage = lazy(() => import("./Pages/SubjectHubPage"));
const SubjectProgressPage = lazy(() => import("./Pages/SubjectProgressPage"));
const GradesPage = lazy(() => import("./Pages/GradesPage"));
const ExamsPage = lazy(() => import("./Pages/ExamsPage"));
const FlashcardsPage = lazy(() => import("./Pages/FlashcardsPage"));
const FlashcardDeckPage = lazy(() => import("./Pages/FlashcardDeckPage"));

// ==============================================
// SCROLL TO TOP COMPONENT
// ==============================================
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

// ==============================================
// PAGE LOADER using LoadingSpinner component
// ==============================================
function PageLoader() {
  return <LoadingSpinner fullScreen message="Loading page…" />;
}

// ==============================================
// MAIN APP COMPONENT
// ==============================================
function App() {
  const [showSplash, setShowSplash] = useState(true);

  // Handle splash screen completion
  const handleSplashComplete = () => {
    setShowSplash(false);
  };

  return (
    <ThemeProvider>
      {showSplash ? (
        <Splash onComplete={handleSplashComplete} />
      ) : (
        <PreferencesProvider>
          <ThemeApplier />
          <ErrorBoundary>
            <UserProvider>
              <AppProvider>
                <ToastProvider>
                <BrowserRouter>
                  <ScrollToTop />
                  <Suspense fallback={<PageLoader />}>
                    <Routes>
                      {/* ============================================== */}
                      {/* AUTH ROUTES (No layout, no authentication needed) */}
                      {/* ============================================== */}
                      <Route element={<AuthPage />}>
                        {/* Already signed in? These go straight to the dashboard (GuestOnly). */}
                        <Route path="/" element={<GuestOnly><Navigate to="/login" replace /></GuestOnly>} />
                        <Route path="/login" element={<GuestOnly><LoginForm /></GuestOnly>} />
                        <Route path="/signup" element={<GuestOnly><RegisterForm /></GuestOnly>} />
                        <Route path="/verify" element={<VerifyForm />} />
                        <Route path="/forgot-password" element={<ForgotPasswordForm />} />
                        <Route path="/reset-password-verify" element={<ResetPasswordVerify />} />
                        <Route path="/reset-password" element={<ResetPassword />} />
                      </Route>

                      {/* Public: what FocusFlow stores and who handles it */}
                      <Route path="/privacy" element={<PrivacyPage />} />

                      {/* ============================================== */}
                      {/* ONBOARDING — protected but no Layout shell */}
                      {/* ============================================== */}
                      <Route
                        path="/onboarding"
                        element={
                          <ProtectedRoute>
                            <OnboardingPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* ============================================== */}
                      {/* PROTECTED ROUTES (Require authentication + onboarding + Layout) */}
                      {/* ============================================== */}
                      <Route
                        element={
                          <ProtectedRoute>
                            <RequireOnboarding>
                              <Layout />
                            </RequireOnboarding>
                          </ProtectedRoute>
                        }
                      >
                        <Route path="/dashboard" element={<Home />} />
                        <Route path="/focus-mode" element={<FocusModePage />} />
                        <Route path="/routine" element={<TimetablePage />} />
                        <Route path="/routine/view" element={<RoutineView />} />
                        <Route path="/attendance" element={<AttendanceSkylinePage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        {/* 10 new feature routes. notes/goals/time/budget are not in v1
                            (config/featureFlags.js) — FeatureRoute bounces a direct visit
                            back to the dashboard instead of rendering the page. */}
                        <Route path="/notes" element={<FeatureRoute feature="notes"><NotesPage /></FeatureRoute>} />
                        <Route path="/goals" element={<FeatureRoute feature="goals"><GoalsPage /></FeatureRoute>} />
                        <Route path="/habits" element={<HabitsPage />} />
                        <Route path="/projects" element={<KanbanPage />} />
                        <Route path="/time" element={<FeatureRoute feature="timetrack"><TimeTrackPage /></FeatureRoute>} />
                        <Route path="/budget" element={<FeatureRoute feature="finance"><FinancePage /></FeatureRoute>} />
                        <Route path="/subjects" element={<SubjectsPage />} />
                        <Route path="/subjects/progress" element={<SubjectProgressPage />} />
                        <Route path="/subjects/:id" element={<SubjectHubPage />} />
                        <Route path="/grades" element={<GradesPage />} />
                        <Route path="/exams" element={<ExamsPage />} />
                        <Route path="/flashcards" element={<FlashcardsPage />} />
                        <Route path="/flashcards/:deckId" element={<FlashcardDeckPage />} />
                      </Route>

                      {/* ============================================== */}
                      {/* 404 - NOT FOUND ROUTE with Error Boundary */}
                      {/* ============================================== */}
                      <Route path="*" element={<ErrorBoundaryRoute />} />
                    </Routes>
                  </Suspense>
                  {/* First visit: cookie and privacy choice */}
                  <CookieBanner />
                </BrowserRouter>
                </ToastProvider>
              </AppProvider>
            </UserProvider>
          </ErrorBoundary>
        </PreferencesProvider>
      )}
      {/* Offline / server-unreachable pages, above everything (even a crash). */}
      <ConnectionGate />
    </ThemeProvider>
  );
}

export default App;
