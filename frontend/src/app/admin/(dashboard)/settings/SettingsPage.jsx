"use client";

import { useState } from "react";
import {
  AnnouncementDeleteModal,
  AnnouncementSettingsCard,
  FeaturedCategoriesCard,
  SettingsHeaderBanner,
  SettingsSectionNav,
  ShippingSettingsCard,
  useAnnouncementSettings,
  useFeaturedCategorySettings,
  useShippingSettings,
} from "@/components/admin/settings";

/**
 * Store settings page: announcement bar, the homepage's featured parent
 * categories and the shipping charges, one section at a time.
 */
export default function SettingsPage({ token, user }) {
  const announcements = useAnnouncementSettings(token);
  const featuredCategories = useFeaturedCategorySettings(token);
  const shipping = useShippingSettings(token);
  const [settingsSection, setSettingsSection] = useState("announcements");

  return (
    <div className="settings-dashboard">
      <SettingsHeaderBanner email={user?.email} />

      <SettingsSectionNav
        activeSection={settingsSection}
        onSectionChange={setSettingsSection}
      />

      {settingsSection === "announcements" && <AnnouncementSettingsCard settings={announcements} />}

      {settingsSection === "store" && <FeaturedCategoriesCard settings={featuredCategories} />}

      {settingsSection === "shipping" && <ShippingSettingsCard settings={shipping} />}

      <AnnouncementDeleteModal
        index={announcements.pendingDelete}
        onCancel={announcements.cancelDelete}
        onConfirm={announcements.confirmDelete}
      />
    </div>
  );
}
