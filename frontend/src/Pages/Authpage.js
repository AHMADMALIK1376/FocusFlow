// src/Pages/Authpage.js
import React, { useState, useEffect } from "react";
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { pageAfterSignIn } from "../services/afterSignIn";
import { markNeedsOnboarding } from "../features/onboarding/needsOnboarding";
import { setToken } from "../services/api";
import { allowsGoogle, setConsent } from "../features/consent/consent";
import { loadGoogleScript } from "../features/consent/googleSignIn";
import Lottie from "lottie-react"; 

import workingAnimationData from "../assets/animation/Man Working on Laptop in Office.json"; 
import securityAnimationData from "../assets/animation/Profile Password Unlock.json"; 
import { useThemedLottie } from "../preferences/useThemedLottie";

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [askGoogle, setAskGoogle] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const isLogin = location.pathname === "/login";
  const isVerify = location.pathname === "/verify";
  const isSignup = location.pathname === "/signup";
  const animationData = useThemedLottie(isVerify ? securityAnimationData : workingAnimationData); // decoration follows the brand colour
  const syncTransition = "transition-all duration-[700ms] ease-[cubic-bezier(0.4,0,0.2,1)]";

  // Google Sign-In Handler using native API
  const handleGoogleSignIn = async () => {
    setGoogleError("");

    // Google's script only loads once the student allowed it (cookie choice).
    if (!allowsGoogle()) {
      setAskGoogle(true);
      return;
    }
    setAskGoogle(false);
    setIsGoogleLoading(true);

    try {
      await loadGoogleScript();
    } catch {
      setGoogleError("Google Sign-In could not be loaded. Check your connection and try again.");
      setIsGoogleLoading(false);
      return;
    }

    if (!window.google) {
      console.error("Google API not loaded");
      setGoogleError("Google Sign-In is loading. Please try again.");
      setIsGoogleLoading(false);
      return;
    }

    // Initialize Google Sign-In
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: "285851687753-cp7vra60rvs4l6378jt3gvh9i0gb59v6.apps.googleusercontent.com",
      scope: "email profile openid",
      callback: async (tokenResponse) => {
        console.log("Google Token Response:", tokenResponse);
        
        try {
          // Send token to backend
          const response = await fetch(`${process.env.REACT_APP_API_URL || ''}/api/auth/google`, {
            credentials: 'include',
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
              access_token: tokenResponse.access_token 
            }),
          });
          
          const data = await response.json();
          
          if (data.success) {
            setToken('session');
            localStorage.setItem('focus_username', data.user?.fullName || data.user?.email || 'User');
            // A first-ever Google sign-in gets the welcome set-up; later ones go straight in.
            if (data.isNewUser) markNeedsOnboarding();
            navigate(data.isNewUser ? '/onboarding' : pageAfterSignIn());
          } else {
            setGoogleError(data.error || "Google login failed");
            alert(data.error || "Google login failed");
          }
        } catch (error) {
          console.error("Error during Google login:", error);
          setGoogleError("Network error. Please check your connection.");
          alert("Something went wrong. Please try again.");
        } finally {
          setIsGoogleLoading(false);
        }
      },
      onError: (error) => {
        console.error("Google OAuth Error:", error);
        setGoogleError("Google authentication failed. Please try again.");
        setIsGoogleLoading(false);
      }
    });

    client.requestAccessToken();
  };

  return (
    <div className="relative flex justify-center items-center min-h-[100dvh] md:h-screen p-4 md:p-0 font-sans md:overflow-hidden bg-canvas">
      
      {/* BACKGROUND LAYER */}
      <div className={`absolute inset-0 hidden md:flex w-[200%] h-full will-change-transform ${syncTransition} ${isLogin ? 'translate-x-0' : '-translate-x-1/2'}`}>
        <div className="flex w-1/2 h-full">
          <div className="w-1/2 h-full bg-brand"></div>
          <div className="w-1/2 h-full bg-canvas"></div>
        </div>
        <div className="flex w-1/2 h-full">
          <div className="w-1/2 h-full bg-canvas"></div>
          <div className="w-1/2 h-full bg-brand"></div>
        </div>
      </div>

      {/* MAIN AUTH CARD */}
      <div className="relative z-10 bg-surface rounded-[28px] md:rounded-[50px] shadow-[0_30px_60px_-24px_rgb(var(--brand)/0.38),inset_0_6px_12px_rgb(var(--highlight)/0.9)] w-full max-w-[480px] md:w-[900px] md:max-w-[95%] md:min-h-[620px] overflow-hidden border border-[rgb(var(--ink)/0.06)] animate-in fade-in duration-500">
        
        {/* PHONE HEADER: a short brand strip instead of the sliding hero */}
        <div className="md:hidden bg-grad-hero text-on-brand text-center px-5 pt-7 pb-6">
          <p className="text-2xl font-black tracking-[4px]">FOCUS FLOW</p>
          <p className="mt-1.5 text-xs font-bold tracking-[3px] uppercase opacity-90">
            {isVerify ? "Identity Check" : isLogin ? "The Ascent Awaits." : isSignup ? "System Ready." : "Reset Access"}
          </p>
        </div>

        {/* TOP TITLE */}
        <div className="hidden md:flex absolute top-10 w-full justify-center items-center gap-4 z-[1000] tracking-[4px] pointer-events-none">
          <span className={`text-3xl font-black transition-colors duration-[700ms] ${isLogin ? 'text-brand' : 'text-on-brand'}`}>FOCUS</span>
          <span className={`text-3xl font-black transition-colors duration-[700ms] ${isLogin ? 'text-on-brand' : 'text-brand'}`}>FLOW</span>
        </div>

        {/* FORMS SIDE */}
        <div className={`relative md:absolute md:top-0 md:h-full w-full md:w-1/2 will-change-transform ${syncTransition} ${isLogin ? 'md:left-0' : 'md:translate-x-full'}`}>
          <div className="relative w-full md:h-full flex flex-col bg-surface items-center pt-6 px-5 pb-6 md:pt-28 md:px-10 md:pb-0">
            
            <div className="w-full z-10">
              <Outlet />
            </div>

            {!isVerify && (
              <div className="w-full flex flex-col items-center md:px-10 mt-2 md:mt-4">
                {/* Error message display */}
                {googleError && (
                  <div className="mb-3 w-full p-2 bg-focus/10 border border-focus/20 rounded-token-sm text-center">
                    <p className="text-[12px] md:text-[10px] text-focus font-medium">{googleError}</p>
                  </div>
                )}
                
                {askGoogle && (
                  <div className="w-full p-3 rounded-token-md bg-surface-2 shadow-neu-inset text-center" role="alert">
                    <p className="text-[11px] text-muted leading-relaxed">
                      Signing in with Google loads Google&apos;s own script, and Google may set its cookies.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center mt-2">
                      <button type="button" onClick={() => { setConsent("all"); handleGoogleSignIn(); }}
                        className="px-4 py-3 md:py-2 rounded-token-md bg-grad-hero text-on-brand shadow-clay-brand text-[10px] font-black tracking-widest uppercase">
                        Allow and continue
                      </button>
                      <button type="button" onClick={() => setAskGoogle(false)}
                        className="px-4 py-3 md:py-2 rounded-token-md bg-surface text-ink shadow-neu-sm text-[10px] font-black tracking-widest uppercase">
                        Not now
                      </button>
                    </div>
                  </div>
                )}

                {!askGoogle && (
                <button 
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading}
                  className="w-full flex items-center justify-center gap-3 py-4 rounded-token-md bg-surface text-ink shadow-clay-sage hover:-translate-y-0.5 active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGoogleLoading ? (
                    <>
                      <LoadingSpinner size={26} message={null} />
                      <span className="text-[11px] font-black text-muted tracking-widest uppercase">
                        Connecting...
                      </span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                        <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
                        <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
                        <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
                        <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
                      </svg>
                      <span className="text-[11px] font-black text-muted tracking-widest uppercase">
                        Sync with Google
                      </span>
                    </>
                  )}
                </button>
                )}

                {(isLogin || isSignup) && (
                  <p className="md:hidden mt-3 text-center text-sm text-muted">
                    {isLogin ? "New to FocusFlow?" : "Already have an account?"}{" "}
                    <Link to={isLogin ? "/signup" : "/login"} className="inline-flex items-center min-h-[44px] font-black text-brand">
                      {isLogin ? "Create an account" : "Sign in"}
                    </Link>
                  </p>
                )}

                <Link to="/privacy" className="mt-1 md:mt-3 py-[13px] md:py-0 text-[12px] md:text-[10px] font-bold text-muted hover:text-brand transition-colors">
                  Privacy and cookies
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* VISUAL SIDE */}
        <div className={`hidden md:block absolute top-0 left-1/2 w-1/2 h-full z-[100] will-change-transform ${syncTransition} ${!isLogin ? '-translate-x-full' : ''}`}>
          <div className="bg-grad-hero h-full w-full flex items-center justify-center relative overflow-hidden">
            <div className="flex flex-col items-center p-12 pt-20 text-center text-on-brand relative z-10">
              
              <div className="w-64 h-64 mb-6">
                {isLoaded && (
                  <Lottie 
                    key={isVerify ? "v-anim" : "a-anim"}
                    animationData={animationData} 
                    loop={true} 
                    className="w-full h-full transition-opacity duration-500" 
                  />
                )}
              </div>

              <div className="mt-4">
                <h1 className="text-3xl font-black tracking-tight leading-tight uppercase">
                  {isVerify ? "Identity Check" : isLogin ? "The Ascent Awaits." : "System Ready."}
                </h1>
                {!isVerify && (
                  <button
                    type="button"
                    className="mt-8 px-10 py-3 rounded-2xl font-black text-xs tracking-widest uppercase transition-all duration-300 border-2 border-on-brand text-on-brand hover:bg-on-brand hover:text-brand"
                    onClick={() => navigate(isLogin ? "/signup" : "/login")}
                  >
                    {isLogin ? "Join the Tribe" : "Enter Portal"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}