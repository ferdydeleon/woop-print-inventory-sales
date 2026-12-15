import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createStatementHtml, filterOrdersByDate, getStatementTotals, type StatementOrder } from "./customer-statement";

const orders: StatementOrder[] = [
  { orderDate: "2026-01-01", orderStatus: "Active", grandTotal: 100, totalPaid: 25, balance: 75 },
  { orderDate: "2026-01-31", orderStatus: "Archived", grandTotal: 50, totalPaid: 60, balance: 0 },
  { orderDate: "2026-01-15", orderStatus: "Cancelled", grandTotal: 200, totalPaid: 20, balance: 180 },
  { orderDate: "2026-02-01", orderStatus: "Active", grandTotal: 10, totalPaid: 0, balance: 10 },
];

test("filters order dates inclusively with optional bounds", () => {
  assert.equal(filterOrdersByDate(orders, "2026-01-01", "2026-01-31").length, 3);
  assert.equal(filterOrdersByDate(orders, "", "2026-01-01").length, 1);
  assert.equal(filterOrdersByDate(orders, "2026-02-01", "").length, 1);
  assert.equal(filterOrdersByDate(orders, "", "").length, 4);
});

test("totals exclude cancelled orders and use recorded payments and balances", () => {
  const january = filterOrdersByDate(orders, "2026-01-01", "2026-01-31");
  assert.deepEqual(getStatementTotals(january), { count: 2, amount: 150, paid: 85, balance: 75 });
  assert.deepEqual(getStatementTotals([]), { count: 0, amount: 0, paid: 0, balance: 0 });
});

test("statement shows selected orders, current amounts, and escaped customer details", () => {
  const html = createStatementHtml(
    { clientName: "<script>alert(1)</script>", address: "Main & First", contactInfo: "123", email: "test@example.test" },
    [
      { ...orders[0], orderNo: "ORD-1", items: [{ productName: "Jersey <Blue>", qty: 2 }] },
      { ...orders[2], orderNo: "CANCELLED-1", items: [] },
    ],
    "2026-01-01",
    "2026-01-31",
    "January 31, 2026"
  );
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Jersey &lt;Blue&gt; \(Qty 2\)/);
  assert.match(html, /ORD-1/);
  assert.doesNotMatch(html, /CANCELLED-1/);
  assert.match(html, /₱100\.00/);
  assert.match(html, /₱25\.00/);
  assert.match(html, /₱75\.00/);
  assert.match(html, /2026-01-01 to 2026-01-31/);
  assert.match(html, /Payments and balances are current/);
});
