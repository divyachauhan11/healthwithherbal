import { ImagePlus } from "lucide-react";

/**
 * Optional photo picker of the account return/exchange dialog. The browser's
 * own file control is hidden: it reads "No file chosen" as soon as the picked
 * files are taken over by the list below, so the count is shown here instead.
 * @param {object} props
 * @param {boolean} props.disabled Disable while the request is being sent.
 * @param {number} [props.count] Photos chosen so far.
 * @param {(event: Event) => void} props.onChange Handles the picked files.
 */
export function ReturnRequestPhotoField({ disabled, count = 0, onChange }) {
  return (
    <label className="return-request-photo-field">Photos (optional, up to 4)
      <span className="return-request-photo-picker">
        <ImagePlus size={16} aria-hidden="true" />
        <span>
          {count > 0
            ? `${count} photo${count === 1 ? "" : "s"} chosen · tap to add more`
            : "Choose photos"}
        </span>
        <input type="file" accept="image/*" multiple disabled={disabled} onChange={onChange} />
      </span>
      <small>Add photos of the item or issue. JPG, PNG, or WebP; 5 MB max each.</small>
    </label>
  );
}
