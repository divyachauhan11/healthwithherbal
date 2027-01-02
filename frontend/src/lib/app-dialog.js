/**
 * In-page replacements for `window.confirm` and `window.alert`.
 *
 * `confirmDialog` and `alertDialog` can be called from any event handler or
 * hook; the dialog itself is drawn by `<DialogHost />`, mounted once in the
 * root layout. One dialog is shown at a time; later ones wait their turn.
 */

/** @type {((dialog: object|null) => void)|null} */
let host = null;
/** Dialogs waiting to be shown, the first one being on screen. */
const queue = [];

const showNext = () => host?.(queue[0] || null);

function openDialog(dialog) {
  return new Promise((resolve) => {
    // Without a host (server rendering, a page outside the root layout) the
    // question cannot be shown: answer as "not confirmed".
    if (typeof window === "undefined" || !host) {
      resolve(false);
      return;
    }
    queue.push({
      ...dialog,
      resolve: (answer) => {
        queue.shift();
        resolve(answer);
        showNext();
      },
    });
    if (queue.length === 1) showNext();
  });
}

/**
 * Ask the user to confirm an action.
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.message]
 * @param {string} [options.confirmLabel="Confirm"]
 * @param {string} [options.cancelLabel="Cancel"]
 * @param {"danger"|"warning"|"default"} [options.variant="default"]
 * @returns {Promise<boolean>} True when confirmed; false when cancelled or dismissed.
 */
export const confirmDialog = (options) =>
  openDialog({ kind: "confirm", variant: "default", ...options });

/**
 * Tell the user something they must acknowledge (an error, a refused action).
 * @param {string|{title?: string, message: string, confirmLabel?: string}} options
 * @returns {Promise<void>} Resolves when the dialog is closed.
 */
export const alertDialog = (options) =>
  openDialog({
    kind: "alert",
    variant: "default",
    title: "Please note",
    confirmLabel: "OK",
    ...(typeof options === "string" ? { message: options } : options),
  }).then(() => undefined);

/**
 * Used by `<DialogHost />` only: receive the dialog to show (null for none).
 * @param {(dialog: object|null) => void} listener
 * @returns {() => void} Unregisters the host.
 */
export function registerDialogHost(listener) {
  host = listener;
  showNext();
  return () => {
    if (host === listener) host = null;
  };
}
