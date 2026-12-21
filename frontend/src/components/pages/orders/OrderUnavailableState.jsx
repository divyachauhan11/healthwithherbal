import { CircleAlert, Loader2, PackageCheck } from "lucide-react";

/**
 * Heading and explanation for each situation in which no order can be shown.
 * @param {object} state
 * @param {boolean} state.loading
 * @param {boolean} state.detailMode
 * @param {""|"success"|"failed"|"pending"} state.paymentResult
 * @param {string} state.orderNumber
 * @returns {{title: string, message: string}}
 */
function getUnavailableCopy({ loading, detailMode, paymentResult, orderNumber }) {
  const reference = orderNumber ? ` (reference ${orderNumber})` : "";
  if (loading) {
    return {
      title: "Loading Order Details",
      message: "Please wait while we retrieve this order.",
    };
  }
  if (paymentResult === "failed") {
    return {
      title: "Payment was not completed",
      message: `Your online payment${reference} did not complete and no order was placed. Your bag is unchanged, so you can return to checkout and try again. If money left your account, contact support with the reference above.`,
    };
  }
  if (paymentResult === "pending" || paymentResult === "success") {
    return {
      title: "Payment is being confirmed",
      message: `We are confirming your payment${reference} with PayU. Your order appears under My Account as soon as it is confirmed; if it does not show within a few minutes, contact support with the reference above.`,
    };
  }
  if (detailMode) {
    return {
      title: "Order Not Found",
      message:
        "We could not find this order in your account. Sign in with the account that placed it, or return to your account to choose another order.",
    };
  }
  return {
    title: "No Active Order Found",
    message:
      "We could not find a recently completed order in this session. If you have already placed an order, you can view its live status under your account.",
  };
}

/**
 * Content of the order page while the order loads or when none can be shown:
 * an icon, a heading, an explanation and links onwards. After a PayU return
 * without a viewable order it explains the payment result instead of
 * reporting a missing order. Rendered inside the page's `order-placed-wrapper`.
 * @param {object} props
 * @param {boolean} props.loading Order details are still being fetched.
 * @param {boolean} props.detailMode Viewing `/account/orders/:orderId` rather than the confirmation page.
 * @param {""|"success"|"failed"|"pending"} [props.paymentResult] PayU result, "" when not returning from PayU.
 * @param {string} [props.orderNumber] Order number PayU returned with.
 * @param {(page: string, options?: object) => void} props.navigate Storefront navigation.
 */
export function OrderUnavailableState({
  loading,
  detailMode,
  paymentResult = "",
  orderNumber = "",
  navigate,
}) {
  const { title, message } = getUnavailableCopy({ loading, detailMode, paymentResult, orderNumber });
  const paymentFailed = !loading && paymentResult === "failed";
  const iconStyle = { margin: "0 auto 18px" };

  return (
    <>
      {loading ? (
        <Loader2 size={40} className="spin-animate" style={iconStyle} />
      ) : paymentFailed ? (
        <CircleAlert size={56} style={{ ...iconStyle, color: "var(--forest)", opacity: 0.7 }} />
      ) : (
        <PackageCheck size={56} style={{ ...iconStyle, color: "var(--forest)", opacity: 0.7 }} />
      )}
      <h2
        style={{
          fontSize: "28px",
          color: "var(--forest-deep)",
          marginBottom: "10px",
        }}
      >
        {title}
      </h2>
      <p
        style={{
          color: "var(--muted)",
          maxWidth: "460px",
          margin: "0 auto 28px",
          fontSize: "15px",
          lineHeight: "1.6",
        }}
      >
        {message}
      </p>
      <div
        style={{
          display: "flex",
          gap: "12px",
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        {paymentFailed ? (
          <button type="button" className="app-button" onClick={() => navigate("checkout")}>
            Return to Checkout
          </button>
        ) : (
          <button
            type="button"
            className="app-button"
            onClick={() => navigate("account", { tab: "orders" })}
          >
            {detailMode ? "Back to My Orders" : "Go to My Account"}
          </button>
        )}
        <button
          type="button"
          className="app-button secondary"
          onClick={() => navigate("home")}
        >
          Back to Home
        </button>
      </div>
    </>
  );
}
