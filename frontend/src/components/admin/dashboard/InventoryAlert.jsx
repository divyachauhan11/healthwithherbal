"use client";

import { Empty } from "../global/Empty";
import { DashboardPanel } from "./DashboardPanel";
import { InventoryAlertFooter } from "./InventoryAlertFooter";
import { InventoryAlertRow } from "./InventoryAlertRow";
import { InventoryAlertViewAll } from "./InventoryAlertViewAll";
import { getInventoryAlertSummary } from "./inventory-alert-utils";
import { useInventoryAlert } from "./useInventoryAlert";

/**
 * Dashboard panel listing up to seven products at or below their stock threshold.
 * @param {Object} props
 * @param {Array<Object>} [props.products=[]] Low stock candidates.
 * @param {number} [props.activeProductCount=0] Active catalog size (for the percentage).
 * @param {() => void} [props.onViewAll] Opens the low stock page.
 */
export function InventoryAlert({ products = [], activeProductCount = 0, totalCount, onViewAll }) {
  const { lowStock, visible } = useInventoryAlert(products, activeProductCount);

  const count = totalCount ?? lowStock.length;
  const percentage = activeProductCount ? Math.round(count / activeProductCount * 100) : 0;

  return (
    <DashboardPanel title="Inventory alert" description={getInventoryAlertSummary(count, percentage)} className="stock" action={<InventoryAlertViewAll count={count} onViewAll={onViewAll} />}>
      <div className="stock-items-container">
        {visible.length ? visible.map((product) => (
          <InventoryAlertRow key={product._id} product={product} />
        )) : <Empty>All active products are above their stock threshold.</Empty>}
      </div>
      {count > 7 && <InventoryAlertFooter total={count} onViewAll={onViewAll} />}
    </DashboardPanel>
  );
}
