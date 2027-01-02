import { FieldHint } from "./FieldHint";
import { FieldLabel } from "./FieldLabel";

/**
 * Standard `<input>` field (text, number, date, tel, ...) of a FormModal schema.
 * @param {object} props
 * @param {object} props.field Field config (type, label, min/max, lengths, step, uppercase, help, ...).
 *   `required` and `pattern` may be functions of the form values; `suggestions` offers a list of
 *   values to pick from while still accepting anything typed.
 * @param {boolean} props.isWide Whether the field spans the full form width.
 * @param {*} props.value Current value.
 * @param {(value: string) => void} props.onChange Receives the new (optionally uppercased) value.
 */
export function TextInputField({ field, isWide, value, onChange, form = {} }) {
  const pattern = typeof field.pattern === "function" ? field.pattern(form) : field.pattern;
  const required = typeof field.required === "function" ? field.required(form) : field.required;
  const suggestionsId = field.suggestions?.length ? `${field.name}-suggestions` : undefined;
  return (
    <label className={isWide ? "wide" : ""}>
      <FieldLabel label={field.label} required={required} />
      <input
        type={field.type || "text"}
        autoComplete={field.autoComplete}
        min={field.min}
        max={field.max}
        minLength={field.minLength}
        maxLength={field.maxLength}
        inputMode={field.inputMode}
        pattern={pattern}
        title={field.title}
        step={field.step}
        required={required}
        list={suggestionsId}
        value={value ?? ""}
        onChange={(e) =>
          onChange(
            field.uppercase
              ? e.target.value.toUpperCase()
              : e.target.value,
          )
        }
        placeholder={field.placeholder || ""}
      />
      {suggestionsId && (
        <datalist id={suggestionsId}>
          {field.suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
        </datalist>
      )}
      {field.help && <FieldHint>{field.help}</FieldHint>}
    </label>
  );
}
