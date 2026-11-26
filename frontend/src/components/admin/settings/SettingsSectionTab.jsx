/**
 * Tab button of the settings section navigation.
 * @param {{active: boolean, onSelect: () => void, children: import("react").ReactNode}} props
 */
export function SettingsSectionTab({ active, onSelect, children }) {
  return (
    <button
      type="button"
      className={`settings-section-tab ${active ? "active" : ""}`}
      aria-current={active ? "page" : undefined}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}
