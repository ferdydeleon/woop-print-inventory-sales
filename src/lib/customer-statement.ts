export interface StatementOrder {
  orderDate: string;
  orderStatus: "Active" | "Cancelled" | "Archived";
  grandTotal: number;
  totalPaid: number;
  balance: number;
}

export interface StatementDocumentOrder extends StatementOrder {
  orderNo: string;
  items: { productName: string; qty: number }[];
}

export interface StatementCustomer {
  clientName: string;
  address: string;
  contactInfo: string;
  email: string;
}

export function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function filterOrdersByDate<T extends StatementOrder>(
  orders: T[],
  from: string,
  to: string
): T[] {
  return orders.filter((order) =>
    (!from || order.orderDate >= from) && (!to || order.orderDate <= to)
  );
}

export function getStatementTotals(orders: StatementOrder[]) {
  const active = orders.filter((order) => order.orderStatus !== "Cancelled");
  const sum = (field: "grandTotal" | "totalPaid" | "balance") =>
    active.reduce((total, order) => total + Math.round(order[field] * 100), 0) / 100;
  return {
    count: active.length,
    amount: sum("grandTotal"),
    paid: sum("totalPaid"),
    balance: sum("balance"),
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] || char);
}

export function createStatementHtml(
  customer: StatementCustomer,
  orders: StatementDocumentOrder[],
  from: string,
  to: string,
  date: string
): string {
  const included = orders.filter((order) => order.orderStatus !== "Cancelled");
  const totals = getStatementTotals(included);
  const range = from || to ? `${from || "Beginning"} to ${to || "Present"}` : "All order dates";
  const rows = included.map((order) => {
    const description = order.items.map((item) => `${item.productName}${item.qty ? ` (Qty ${item.qty})` : ""}`).join(", ") || "Order";
    return `<tr><td>${escapeHtml(order.orderDate)}</td><td>${escapeHtml(order.orderNo)}</td><td>${escapeHtml(description)}</td><td class="amount">${formatPeso(order.grandTotal)}</td><td class="amount">${formatPeso(order.totalPaid)}</td><td class="amount">${formatPeso(order.balance)}</td></tr>`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Customer Statement</title>
    <style>
      *{box-sizing:border-box}body{font:13px Arial,sans-serif;color:#0f172a;margin:0;padding:24px}
      main{max-width:950px;margin:auto}header{background:#0f172a;color:#fff;padding:18px}h1{font-size:20px;margin:0}
      h2{color:#2563a6;font-size:19px;margin:20px 0 12px}.meta{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
      .meta p{margin:4px 0}.label{color:#64748b;font-weight:bold}table{width:100%;border-collapse:collapse;margin:22px 0 0}
      th,td{border:1px solid #cbd5e1;padding:8px;vertical-align:top}th{background:#0f172a;color:white;text-align:left}th.amount{background:#4b80b8}
      .amount{text-align:right;white-space:nowrap}tfoot td{background:#e8f1fa;font-weight:bold}.notice{color:#475569;font-size:12px;margin:12px 0}
      .remittance{margin-top:24px;border-top:1px solid #cbd5e1;padding-top:12px}.remittance p{margin:6px 0}
      @media print{body{padding:0}thead{display:table-header-group}tr{break-inside:avoid}header,th,tfoot td{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
      @media(max-width:600px){body{padding:12px}main{overflow-x:auto}table{min-width:620px}}
    </style></head><body><main>
    <header><h1>WOOP PRINTING SHOP</h1></header><h2>Statement</h2>
    <section class="meta"><div><p><span class="label">Date:</span> ${escapeHtml(date)}</p><p><span class="label">Order dates:</span> ${escapeHtml(range)}</p></div>
    <div><p class="label">Bill To:</p><p>${escapeHtml(customer.clientName)}</p><p>${escapeHtml(customer.address || "")}</p><p>${escapeHtml(customer.contactInfo || "")}</p><p>${escapeHtml(customer.email || "")}</p></div></section>
    <table><thead><tr><th>Date</th><th>Order #</th><th>Description</th><th class="amount">Amount</th><th class="amount">Payment</th><th class="amount">Balance</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6">No orders in the selected date range.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="3">Total</td><td class="amount">${formatPeso(totals.amount)}</td><td class="amount">${formatPeso(totals.paid)}</td><td class="amount">${formatPeso(totals.balance)}</td></tr></tfoot></table>
    <p class="notice">Orders are filtered by order date. Payments and balances are current at the time this statement was generated. Cancelled orders are excluded.</p>
    <section class="remittance"><strong>REMITTANCE</strong><p>Customer Name: ${escapeHtml(customer.clientName)}</p><p>Date: ${escapeHtml(date)}</p><p>Amount Due: <strong>${formatPeso(totals.balance)}</strong></p><p>Amount Enclosed: ____________________</p></section>
    </main></body></html>`;
}
