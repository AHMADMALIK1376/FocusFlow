import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUser } from "./UserContext";
import { getToken } from "../../services/api";
import { rememberPage } from "../../services/afterSignIn";

export default function ProtectedRoute({ children }) {
  const { userName } = useUser();
  const token = getToken();
  const location = useLocation();

  // Check both token AND userName
  if (!token || !userName) {
    rememberPage(location);
    return <Navigate to="/login" replace />;
  }

  return children;
}