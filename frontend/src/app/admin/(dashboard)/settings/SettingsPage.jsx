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
import { IS_INTERNATIONAL_STORE } from "@/lib/store-market";

/**
 * Store settings page: announcement bar, the homepage's featured parent
 * categories and, in the international store, the shipping charges, one
 * section at a time.
 */
export default function SettingsPage({ token, user }) {
  const announcements = useAnnouncementSettings(token);
  const featuredCategories = useFeaturedCategorySettings(token);
  const shipping = useShippingSettings(token, IS_INTERNATIONAL_STORE);
  const [settingsSection, setSettingsSection] = useState("announcements");

  return (
    <div className="settings-dashboard">
      <SettingsHeaderBanner email={user?.email} />

      <SettingsSectionNav
        activeSection={settingsSection}
        onSectionChange={setSettingsSection}
        showShipping={IS_INTERNATIONAL_STORE}
      />

      {settingsSection === "announcements" && <AnnouncementSettingsCard settings={announcements} />}

      {settingsSection === "store" && <FeaturedCategoriesCard settings={featuredCategories} />}

      {settingsSection === "shipping" && IS_INTERNATIONAL_STORE && <ShippingSettingsCard settings={shipping} />}

      <AnnouncementDeleteModal
        index={announcements.pendingDelete}
        onCancel={announcements.cancelDelete}
        onConfirm={announcements.confirmDelete}
      />
    </div>
  );
}
