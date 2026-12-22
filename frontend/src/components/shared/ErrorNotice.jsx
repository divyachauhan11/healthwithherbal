"use client";
import { AlertTriangle, RefreshCw } from "lucide-react";

/**
 * Message for something that could not be loaded or done, with a way forward:
 * a retry button and, optionally, a second action. Used by the storefront,
 * the admin portal and the app-level error pages.
 * @param {object} props
 * @param {string} [props.title="Something went wrong"]
 * @param {string} [props.message] What happened, in plain words.
 * @param {() => void} [props.onRetry] Shows "Try again".
 * @param {string} [props.retryLabel="Try again"]
 * @param {string} [props.secondaryLabel] Label of the second action.
 * @param {() => void} [props.onSecondary]
 * @param {boolean} [props.compact=false] Inline variant for panels and banners.
 */
export function ErrorNotice({
  title = "Something went wrong",
  message = "",
  onRetry,
  retryLabel = "Try again",
  secondaryLabel,
  onSecondary,
  compact = false,
}) {
  return (
    <div className={compact ? "error-notice is-compact" : "error-notice"} role="alert">
      <span className="error-notice-icon" aria-hidden="true">
        <AlertTriangle size={compact ? 18 : 26} />
      </span>
      <div className="error-notice-copy">
        <strong>{title}</strong>
        {message && <p>{message}</p>}
      </div>
      {(onRetry || (secondaryLabel && onSecondary)) && (
        <div className="error-notice-actions">
          {onRetry && (
            <button type="button" className="error-notice-retry" onClick={onRetry}>
              <RefreshCw size={15} /> {retryLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button type="button" className="error-notice-secondary" onClick={onSecondary}>
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
