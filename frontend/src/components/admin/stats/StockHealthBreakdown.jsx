import { StockHealthLegendItem } from "./StockHealthLegendItem";
import { StockHealthSegment } from "./StockHealthSegment";

/**
 * Inventory health bar (healthy / low / out of stock shares) with its legend.
 * @param {{inventory: Object}} props Result of summarizeInventory().
 */
export function StockHealthBreakdown({ inventory }) {
  const { safeStockItems, criticalStockItems, outOfStockItems, totalSkus } = inventory;

  const safeCount = inventory.safeCount ?? safeStockItems.length;
  const criticalCount = inventory.criticalCount ?? criticalStockItems.length;
  const outCount = inventory.outCount ?? outOfStockItems.length;

  return (
    <div style={{ marginBottom: "20px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "6px",
          fontSize: "12px",
          fontWeight: "600",
        }}
      >
        <span>Inventory Health</span>
        <span style={{ color: "#66726c" }}>
          {totalSkus} total SKUs
        </span>
      </div>
      <div
        style={{
          display: "flex",
          height: "10px",
          borderRadius: "6px",
          overflow: "hidden",
          background: "#e5dfd5",
          gap: "2px",
        }}
      >
        <StockHealthSegment count={safeCount} total={totalSkus} color="#10b981" title={`Safe stock: ${safeCount}`} />
        <StockHealthSegment count={criticalCount} total={totalSkus} color="#f59e0b" title={`Critical stock: ${criticalCount}`} />
        <StockHealthSegment count={outCount} total={totalSkus} color="#ef4444" title={`Out of stock: ${outCount}`} />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "8px",
          fontSize: "11px",
          color: "#6b7570",
        }}
      >
        <StockHealthLegendItem color="#10b981" label="Healthy (5+): " count={safeCount} />
        <StockHealthLegendItem color="#f59e0b" label="Low (1-4): " count={criticalCount} />
        <StockHealthLegendItem color="#ef4444" label="Out of stock: " count={outCount} />
      </div>
    </div>
  );
}
