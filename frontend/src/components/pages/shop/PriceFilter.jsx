"use client";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatShopPrice } from "./shop-utils";

/**
 * Number box for one end of the range. The amount is applied when the box is
 * left or Enter is pressed, so it can be typed digit by digit.
 * @param {{label: string, value: number, step: number, onCommit: (value: number) => void}} props
 */
function PriceInput({ label, value, step, onCommit }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText(String(value));
  }, [value]);
  const commit = () => {
    const number = Number(text);
    if (text.trim() === "" || !Number.isFinite(number)) setText(String(value));
    else onCommit(number);
  };
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        step={step}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => { if (event.key === "Enter") commit(); }}
      />
    </label>
  );
}

/**
 * Price filter of the shop sidebar: a two-handle slider with the chosen range
 * shown in rupees and editable as numbers. The range is applied a moment
 * after the handles stop moving, so dragging does not reload the results on
 * every step.
 * @param {object} props
 * @param {{min: number, max: number, step: number}|null} props.bounds Slider ends; the filter is hidden without them.
 * @param {{min: number|null, max: number|null}} props.value Applied range (null: no bound).
 * @param {(range: {min: number, max: number}) => void} props.onChange
 */
export function PriceFilter({ bounds, value, onChange }) {
  const appliedLow = value.min ?? bounds?.min ?? 0;
  const appliedHigh = value.max ?? bounds?.max ?? 0;
  const [draft, setDraft] = useState([appliedLow, appliedHigh]);
  const [low, high] = draft;

  // Follow the applied range (a removed chip, "Clear all", a new view).
  useEffect(() => {
    setDraft([appliedLow, appliedHigh]);
  }, [appliedLow, appliedHigh]);

  // Apply the range once the handles have rested.
  useEffect(() => {
    if (low === appliedLow && high === appliedHigh) return undefined;
    const timer = setTimeout(() => onChange({ min: low, max: high }), 350);
    return () => clearTimeout(timer);
    // `onChange` is recreated on every render of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [low, high, appliedLow, appliedHigh]);

  if (!bounds) return null;

  const { min, max, step } = bounds;
  const span = max - min;
  const clamp = (number) => Math.min(max, Math.max(min, Number.isFinite(number) ? number : min));
  const setLow = (next) => setDraft([Math.min(clamp(next), high), high]);
  const setHigh = (next) => setDraft([low, Math.max(clamp(next), low)]);
  const percent = (amount) => ((amount - min) / span) * 100;

  return (
    <details open className="price-filter">
      <summary>
        Price <ChevronDown size={16} />
      </summary>
      <div className="price-filter-body">
        <p className="price-filter-range" aria-live="polite">
          {formatShopPrice(low)} – {formatShopPrice(high)}
        </p>
        <div
          className="price-slider"
          style={{ "--price-low": `${percent(low)}%`, "--price-high": `${percent(high)}%` }}
        >
          <span className="price-slider-track" aria-hidden="true" />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={low}
            onChange={(event) => setLow(Number(event.target.value))}
            aria-label="Minimum price"
            // Keep the left handle reachable when both sit at the right end.
            style={{ zIndex: low > max - span / 10 ? 3 : 2 }}
          />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={high}
            onChange={(event) => setHigh(Number(event.target.value))}
            aria-label="Maximum price"
          />
        </div>
        <div className="price-filter-inputs">
          <PriceInput label="Min" value={low} step={step} onCommit={setLow} />
          <span aria-hidden="true">–</span>
          <PriceInput label="Max" value={high} step={step} onCommit={setHigh} />
        </div>
      </div>
    </details>
  );
}
