import { Megaphone, Tags, Truck } from "lucide-react";
import { SettingsSectionTab } from "./SettingsSectionTab";

/**
 * Navigation between the settings sections ("announcements", "store" and,
 * in the international store, "shipping").
 * @param {{activeSection: string, onSectionChange: (section: string) => void, showShipping?: boolean}} props
 */
export function SettingsSectionNav({ activeSection, onSectionChange, showShipping = false }) {
  return (
    <nav className="settings-section-nav" aria-label="Settings sections">
      <SettingsSectionTab active={activeSection === "announcements"} onSelect={() => onSectionChange("announcements")}>
        <Megaphone size={16} /> Announcement Bar
      </SettingsSectionTab>
      <SettingsSectionTab active={activeSection === "store"} onSelect={() => onSectionChange("store")}>
        <Tags size={16} /> Featured parent categories
      </SettingsSectionTab>
      {showShipping && (
        <SettingsSectionTab active={activeSection === "shipping"} onSelect={() => onSectionChange("shipping")}>
          <Truck size={16} /> Shipping charges
        </SettingsSectionTab>
      )}
    </nav>
  );
}
