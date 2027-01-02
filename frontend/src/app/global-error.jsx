"use client";

import { useEffect } from "react";

/**
 * Last-resort error screen for a failure in the root layout itself. It
 * replaces the whole document, so it carries its own minimal styles.
 */
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#fffaf0", color: "#1c150f", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 10px" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", color: "#675b50" }}>Please try again. If it keeps happening, reload the page.</p>
          <button type="button" onClick={reset} style={{ padding: "12px 22px", border: 0, borderRadius: 6, background: "#4a2413", color: "#fff", fontSize: 15, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
