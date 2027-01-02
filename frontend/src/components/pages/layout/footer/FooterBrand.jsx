"use client";
import { LOGO_URL } from "@/lib/store-data";
import { InstagramIcon, FacebookIcon } from "@/components/pages/shared/icons";
import { SOCIAL_LINKS } from "@/constants/social-links";
import { FooterSocialButton } from "./FooterSocialButton";

/** Icon for each profile id in `SOCIAL_LINKS`. */
const SOCIAL_ICONS = { instagram: InstagramIcon, facebook: FacebookIcon };

/**
 * Footer brand block: logo, short description and the social profiles that
 * have a link configured (see `constants/social-links.js`).
 */
export function FooterBrand() {
  return (
    <div className="footer-brand">
      <div className="brandmark logo-brandmark">
        <img
          src={LOGO_URL}
          alt="Health With Herbal"
          className="site-logo-img footer-logo"
        />
      </div>
      <p>
        Authentic herbal and Ayurvedic care, selected for modern life and
        delivered worldwide.
      </p>
      {SOCIAL_LINKS.length > 0 && (
        <div className="footer-social">
          {SOCIAL_LINKS.map(({ id, label, href }) => {
            const Icon = SOCIAL_ICONS[id];
            return (
              <FooterSocialButton
                key={id}
                label={label}
                href={href}
                icon={Icon ? <Icon /> : label[0]}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
