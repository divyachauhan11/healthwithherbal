import { Megaphone, Tags } from "lucide-react";
import { SettingsSectionTab } from "./SettingsSectionTab";

/**
 * Navigation between the settings sections ("announcements", "returns", "store").
 * @param {{activeSection: string, onSectionChange: (section: string) => void}} props
 */
export function SettingsSectionNav({ activeSection, onSectionChange }) {
  return (
    <nav className="settings-section-nav" aria-label="Settings sections">
      <SettingsSectionTab active={activeSection === "announcements"} onSelect={() => onSectionChange("announcements")}>
        <Megaphone size={16} /> Announcement Bar
      </SettingsSectionTab>
      <SettingsSectionTab active={activeSection === "store"} onSelect={() => onSectionChange("store")}>
        <Tags size={16} /> Featured parent categories
      </SettingsSectionTab>
    </nav>
  );
}
