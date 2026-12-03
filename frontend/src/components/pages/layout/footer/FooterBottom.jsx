"use client";

/**
 * Footer bottom bar with the copyright line.
 */
export function FooterBottom() {
  return (
    <div className="page-width footer-bottom">
      <span>
        © {new Date().getFullYear()} Health with Herbal. All rights reserved.
      </span>
      <div className="footer-bottom-right">
        <span className="footer-credit">
          DESIGNED AND DEVELOPED BY{" "}
          <a href="https://jinraitech.com/" target="_blank" rel="noreferrer">
            JINRAI TECHNOLOGIES
          </a>
        </span>
      </div>
    </div>
  );
}
