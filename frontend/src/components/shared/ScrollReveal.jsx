"use client";
import { useEffect } from "react";

/** Blocks that rise into place the first time they are scrolled to. */
const TARGETS = [
  ".section-heading",
  ".section-row",
  ".product-card:not(.product-card-skeleton)",
  ".category-card",
  ".why-card",
  ".story-stat",
  ".blog-card-item",
  ".review-card-item",
].join(", ");

/** Delay between blocks that come into view together (a row of cards). */
const STAGGER_MS = 55;
const MAX_STAGGER_STEPS = 5;
/** Length of the `.reveal` transition in base.css, plus a little slack. */
const REVEAL_MS = 650;

/**
 * Lets content below the fold fade up as it is scrolled to. Renders nothing.
 *
 * Only blocks that are still below the window when they appear are hidden,
 * so what a visitor sees on arrival never moves; once a block has been shown
 * its helper classes are removed again. Does nothing when the visitor asks
 * for reduced motion, and without it every block is simply visible.
 * @param {object} props
 * @param {string} [props.root] Selector of the element whose content is watched.
 */
export function ScrollReveal({ root = ".app-shell" }) {
  useEffect(() => {
    const container = document.querySelector(root);
    if (!container || typeof IntersectionObserver === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const seen = new WeakSet();
    const timers = new Set();

    const finish = (element) => {
      element.classList.remove("reveal", "is-revealed");
      element.style.removeProperty("transition-delay");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        let step = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target;
          observer.unobserve(element);
          const delay = Math.min(step, MAX_STAGGER_STEPS) * STAGGER_MS;
          step += 1;
          if (delay) element.style.transitionDelay = `${delay}ms`;
          element.classList.add("is-revealed");
          const timer = setTimeout(() => {
            timers.delete(timer);
            finish(element);
          }, delay + REVEAL_MS);
          timers.add(timer);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.01 },
    );

    const consider = (element) => {
      if (seen.has(element)) return;
      seen.add(element);
      // On screen already, or inside a block that will be revealed as a whole.
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      if (element.parentElement?.closest(".reveal")) return;
      element.classList.add("reveal");
      observer.observe(element);
    };

    const scan = (node) => {
      if (node.matches(TARGETS)) consider(node);
      node.querySelectorAll(TARGETS).forEach(consider);
    };

    scan(container);
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scan(node);
        }
      }
    });
    mutations.observe(container, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
      timers.forEach(clearTimeout);
      container.querySelectorAll(".reveal").forEach(finish);
    };
  }, [root]);

  return null;
}
