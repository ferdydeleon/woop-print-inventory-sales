import { strict as assert } from "node:assert";
import { test } from "node:test";
import { filterOrdersByStatusAndType } from "./order-list-filters";

const orders = [
  { id: "1", productionStatus: "Pending", isRush: false },
  { id: "2", productionStatus: "Pending", isRush: true },
  { id: "3", productionStatus: "In Production", isRush: true },
];

test("filters pending production status and order type independently and together", () => {
  assert.deepEqual(filterOrdersByStatusAndType(orders, "", "all"), orders);
  assert.deepEqual(filterOrdersByStatusAndType(orders, "Pending", "all").map((order) => order.id), ["1", "2"]);
  assert.deepEqual(filterOrdersByStatusAndType(orders, "", "regular").map((order) => order.id), ["1"]);
  assert.deepEqual(filterOrdersByStatusAndType(orders, "", "rush").map((order) => order.id), ["2", "3"]);
  assert.deepEqual(filterOrdersByStatusAndType(orders, "Pending", "rush").map((order) => order.id), ["2"]);
  assert.deepEqual(filterOrdersByStatusAndType(orders, "Ready", "regular"), []);
});
