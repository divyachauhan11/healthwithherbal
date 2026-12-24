import { Check, Copy, Truck } from "lucide-react";
import { OrderInfoCard } from "./OrderInfoCard";
import { useCopyToClipboard } from "./useCopyToClipboard";

/**
 * "Shipment Tracking" card of the order page: the courier that carries the
 * parcel and its tracking number (with a copy button), as entered by the store.
 * @param {object} props
 * @param {string} [props.courierName] Courier carrying the parcel.
 * @param {string} [props.trackingId] Courier tracking number.
 */
export function OrderTrackingCard({ courierName, trackingId }) {
  const { copied, copy } = useCopyToClipboard();

  return (
    <OrderInfoCard icon={Truck} title="Shipment Tracking">
      {courierName && (
        <div className="contact-row">
          <span>Courier:</span>{" "}
          <strong>{courierName}</strong>
        </div>
      )}
      {trackingId ? (
        <>
          <div className="contact-row order-tracking-number">
            <span>Tracking number:</span>{" "}
            <strong>{trackingId}</strong>
            <button type="button" className="copy-order-btn" onClick={() => copy(trackingId)} title="Copy tracking number">
              {copied ? <><Check size={14} color="#15803d" /> Copied</> : <><Copy size={14} /> Copy</>}
            </button>
          </div>
          <p className="order-tracking-hint">
            Enter this number on {courierName ? `the ${courierName} website` : "the courier's website"} to follow your parcel.
          </p>
        </>
      ) : (
        <p className="order-tracking-hint">The tracking number will appear here as soon as it is available.</p>
      )}
    </OrderInfoCard>
  );
}
