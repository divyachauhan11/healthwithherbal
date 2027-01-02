"use client";

import { useEffect } from "react";
import { ErrorNotice } from "@/components/shared/ErrorNotice";

/**
 * Shown when a page throws while rendering, instead of a blank screen.
 * "Try again" re-renders the page; "Go to the home page" starts afresh.
 */
export default function PageError({ error, reset }) {
  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <main className="error-page">
      <ErrorNotice
        title="This page ran into a problem"
        message="Nothing was lost. Try again, or go back to the home page."
        onRetry={reset}
        secondaryLabel="Go to the home page"
        onSecondary={() => window.location.assign("/")}
      />
    </main>
  );
}
