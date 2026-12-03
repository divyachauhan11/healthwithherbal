"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { AnnouncementMarqueeGroup } from "./AnnouncementMarqueeGroup";

/**
 * Scrolling announcement bar; renders nothing without announcements. The items
 * repeats enough copies to fill the viewport and loop seamlessly.
 * @param {{announcements?: string[]}} props
 */
export function AnnouncementMarquee({ announcements = [] }) {
  const wrapperRef = useRef(null);
  const trackRef = useRef(null);
  const [marquee, setMarquee] = useState({ copies: 2, groupWidth: 0 });
  const allItems = announcements
    .map((item) => String(item || "").trim())
    .filter(Boolean);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const firstGroup = trackRef.current?.firstElementChild;
    if (!wrapper || !firstGroup) return undefined;

    const measure = () => {
      const groupWidth = firstGroup.getBoundingClientRect().width;
      if (!groupWidth) return;
      const copies = Math.max(2, Math.ceil(wrapper.clientWidth / groupWidth) + 1);
      setMarquee((current) =>
        current.copies === copies && current.groupWidth === groupWidth
          ? current
          : { copies, groupWidth },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    observer.observe(firstGroup);
    return () => observer.disconnect();
  }, [allItems.join("\u0000")]);

  if (!allItems.length) return null;

  return (
    <div className="announcement-marquee-wrapper" ref={wrapperRef} role="region" aria-label="Announcements">
      <div
        className="announcement-marquee-track"
        ref={trackRef}
        style={{ "--marquee-group-width": `${marquee.groupWidth}px` }}
      >
        {Array.from({ length: marquee.copies }, (_, index) => (
          <AnnouncementMarqueeGroup
            key={`ann-group-${index + 1}`}
            items={allItems}
            keyPrefix={`ann-${index + 1}`}
            ariaHidden={index > 0 ? "true" : undefined}
          />
        ))}
      </div>
    </div>
  );
}
