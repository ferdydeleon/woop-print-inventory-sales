export type OrderTypeFilter = "all" | "regular" | "rush";

export function filterOrdersByStatusAndType<T extends { productionStatus: string; isRush: boolean }>(
  orders: T[],
  productionStatus: string,
  orderType: OrderTypeFilter
): T[] {
  return orders.filter((order) =>
    (!productionStatus || order.productionStatus === productionStatus) &&
    (orderType === "all" || order.isRush === (orderType === "rush"))
  );
}
