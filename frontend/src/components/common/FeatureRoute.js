// Guards a page route that is not in v1 (config/featureFlags.js). Typing or bookmarking
// the URL directly — the nav link is already hidden — lands back on the dashboard instead
// of rendering the page. The matching API is blocked server-side too
// (backend/middleware/featureFlag.js), so this is a redirect for a real visitor, not
// the thing standing between a disabled feature and its data.
import React from "react";
import { Navigate } from "react-router-dom";
import { isFeatureEnabled } from "../../config/featureFlags";

export default function FeatureRoute({ feature, children }) {
  if (!isFeatureEnabled(feature)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
