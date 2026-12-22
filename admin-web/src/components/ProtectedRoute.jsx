import React from "react";
import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../context/AdminAuthContext";
import LoadingState from "./LoadingState";

export default function ProtectedRoute({ children }) {
  const { session, isAdmin, initializing } = useAdminAuth();

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying administrator session…" />
        </div>
      </div>
    );
  }

  if (!session || isAdmin !== true) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
