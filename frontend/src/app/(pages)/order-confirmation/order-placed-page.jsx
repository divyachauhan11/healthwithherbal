"use client";
import { CardListSkeleton, SkeletonBlock } from "@/components/shared/Skeleton";
import { useState } from "react";
import { ProductReviewModal } from "@/components/pages/modals";
import {
  OrderActionsRow,
  OrderBillingAddressCard,
  OrderConfirmationHero,
  OrderDeliveryAddressCard,
  OrderHelpCard,
  OrderItemsCard,
  OrderPaymentMethodCard,
  OrderReturnExchangePanel,
  OrderStatusTimeline,
  OrderTrackingCard,
  OrderUnavailableState,
  useCopyToClipboard,
  useLiveOrder,
  useOrderSource,
} from "@/components/pages/orders";
import { ORDER_STATUSES } from "@/constants/statuses";

/**
 * Order confirmation (after checkout / PayU) and order details page
 * (`detailMode`, `/account/orders/:orderId`). The order comes from the
 * `order` prop, the PayU return, the URL or the last saved order, and its
 * status stays current (periodic re-reads and cross-tab updates).
 */
export function OrderPlacedPage({
  order,
  navigate,
  openContent,
  currentUser,
  openProduct,
  detailMode = false,
}) {
  const { copied, copy } = useCopyToClipboard();
  const [reviewModalItem, setReviewModalItem] = useState(null);
  const { rawOrder, loadingDetail, paymentResult, returnedOrderNumber } = useOrderSource({ order, detailMode });
  const { displayOrder, currentStatus } = useLiveOrder(rawOrder);

  if (!displayOrder && loadingDetail) {
    return (
      <div className="order-placed-wrapper page-width order-page-skeleton" role="status" aria-label="Loading order" aria-busy="true">
        <SkeletonBlock width="min(360px, 80%)" height={34} />
        <SkeletonBlock width="min(240px, 60%)" height={16} />
        <SkeletonBlock height={90} radius={14} />
        <CardListSkeleton count={2} label="Loading order items" />
        <SkeletonBlock height={160} radius={14} />
      </div>
    );
  }

  if (!displayOrder) {
    return (
      <div
        className="order-placed-wrapper page-width"
        style={{ padding: "80px 20px", textAlign: "center" }}
      >
        <OrderUnavailableState
          loading={loadingDetail}
          detailMode={detailMode}
          paymentResult={paymentResult}
          orderNumber={returnedOrderNumber}
          navigate={navigate}
        />
      </div>
    );
  }

  const orderId = displayOrder.orderNumber || displayOrder._id;
  const showDeliveredSupport = detailMode && currentStatus === ORDER_STATUSES[3];

  return (
    <div className="order-placed-wrapper page-width">
      <OrderConfirmationHero
        order={displayOrder}
        detailMode={detailMode}
        paymentResult={paymentResult}
        copied={copied}
        onCopyOrderNumber={() => copy(displayOrder.orderNumber)}
      />

      <OrderStatusTimeline
        status={currentStatus}
        returnExchangeRequests={displayOrder.returnExchangeRequests}
      />

      <div className="order-placed-details-grid">
        <div className="order-placed-main-col">
          <OrderItemsCard
            order={displayOrder}
            status={currentStatus}
            onReviewItem={setReviewModalItem}
            onOpenProduct={openProduct}
          />
        </div>

        <div className="order-placed-side-col">
          <OrderDeliveryAddressCard
            address={displayOrder.shippingAddress || displayOrder.customer || {}}
          />
          <OrderPaymentMethodCard
            paymentStatus={displayOrder.paymentStatus}
          />
          {(displayOrder.courierName || displayOrder.trackingId) && (
            <OrderTrackingCard courierName={displayOrder.courierName} trackingId={displayOrder.trackingId} />
          )}
          {displayOrder.billingAddress && (
            <OrderBillingAddressCard address={displayOrder.billingAddress} />
          )}
          <OrderHelpCard orderNumber={displayOrder.orderNumber} />
        </div>
      </div>

      {showDeliveredSupport && (
        <OrderReturnExchangePanel
          onRequest={() => openContent?.("Contact Us", { orderNumber: orderId })}
        />
      )}
      <OrderActionsRow
        detailMode={detailMode}
        showInvoice={showDeliveredSupport}
        onGenerateInvoice={() => navigate("order-invoice", { orderId })}
        navigate={navigate}
      />

      <ProductReviewModal
        isOpen={Boolean(reviewModalItem)}
        onClose={() => setReviewModalItem(null)}
        product={reviewModalItem}
        order={displayOrder}
        currentUser={currentUser}
      />
    </div>
  );
}
