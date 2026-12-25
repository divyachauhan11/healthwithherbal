import { CLOSED_ORDER_STATUSES, OrderCancelledNotice } from "./OrderCancelledNotice";
import { OrderStageSteps } from "./OrderStageSteps";
import { ReturnExchangeProgressSection } from "./ReturnExchangeProgressSection";

/**
 * "Order Status & Dispatch Timeline" card: live status indicator, the delivery
 * timeline (or a cancelled / returned / refunded notice) and the progress of any return/exchange
 * requests.
 * @param {object} props
 * @param {string} props.status Lower-cased live order status.
 * @param {object[]} [props.returnExchangeRequests] The order's return/exchange requests.
 */
export function OrderStatusTimeline({ status, returnExchangeRequests }) {
  return (
    <div className="order-tracker-card">
      <div className="tracker-card-top-row">
        <h3 className="tracker-card-title">
          Order Status & Dispatch Timeline
        </h3>
        <div className={`tracker-live-indicator status-${status}`}>
          <span className="live-pulse-dot" />
          <span className="live-status-label">
            Status: <strong>{status.toUpperCase()}</strong>
          </span>
        </div>
      </div>

      {CLOSED_ORDER_STATUSES.includes(status) ? (
        <OrderCancelledNotice status={status} />
      ) : (
        <OrderStageSteps status={status} />
      )}
      {(returnExchangeRequests || []).length > 0 && (
        <ReturnExchangeProgressSection requests={returnExchangeRequests} />
      )}
    </div>
  );
}
