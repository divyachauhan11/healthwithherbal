import { RotateCcw, XCircle } from "lucide-react";
import { ORDER_STATUSES } from "@/constants/statuses";

const NOTICES = {
  [ORDER_STATUSES[4]]: {
    tone: "",
    title: "This order has been cancelled by the store administrator.",
    text: "If you have any questions or require assistance, please contact our herbal care team.",
  },
  [ORDER_STATUSES[5]]: {
    tone: "is-returned",
    title: "This order has been returned.",
    text: "We have received the items back. Your refund is being arranged and this page will update once it is issued.",
  },
  [ORDER_STATUSES[6]]: {
    tone: "is-refunded",
    title: "This order has been refunded.",
    text: "The amount goes back to your original payment method and can take a few business days to appear.",
  },
};

/** Statuses that end an order, shown as a notice instead of the delivery timeline. */
export const CLOSED_ORDER_STATUSES = Object.keys(NOTICES);

/**
 * Notice shown in place of the delivery timeline when the order was
 * cancelled, returned or refunded.
 * @param {{status?: string}} props
 */
export function OrderCancelledNotice({ status = ORDER_STATUSES[4] }) {
  const notice = NOTICES[status] || NOTICES[ORDER_STATUSES[4]];
  const Icon = status === ORDER_STATUSES[4] ? XCircle : RotateCcw;
  return (
    <div className={`order-cancelled-box ${notice.tone}`.trim()}>
      <Icon size={22} />
      <div>
        <strong>{notice.title}</strong>
        <p>{notice.text}</p>
      </div>
    </div>
  );
}
