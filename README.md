This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Production inventory

Add stock in Materials Inventory, then configure each catalog product's material
recipe using those inventory items, including ink. Older recipes must have their
materials selected again. Area-based recipes require the order item's length,
width, and unit; size-based recipes require a complete size breakdown.

Starting a job at **In Production** or a later status deducts its recipe once.
The job is blocked if its recipe, dimensions, sizes, or stock are insufficient.
Stock movements are recorded in the same transaction, rounded up to 0.001 of the
inventory unit. Cancelling an order does not return stock automatically.

For jobs already in production before stock tracking, reconcile the stock
manually, then use **Mark Stock Reconciled** in the job and enter notes. This
does not deduct stock. Orders and jersey sizes cannot be edited after stock has
been consumed; use manual adjustments and a new order where necessary.

## Customer contacts

Orders can include a contact number, email, and Facebook name or link. Existing
contact information is retained as entered; update it in Customer Database if
it contains an email or Facebook contact instead of a number. The database user
needs permission to add the two contact columns when the app first loads them.

In a customer profile, filter by order date and select **View / Print
Statement**. The statement shows the current paid amount and balance for each
matching order, not a historical balance as of the selected end date.
Cancelled orders are excluded from statement totals.

## Importing a player list

In an order item's jersey details, choose **Import CSV**. Use a UTF-8 CSV with
the columns `Player Name,Jersey Number,Size`, for example:

```csv
Player Name,Jersey Number,Size
Juan Dela Cruz,05,M
Maria Reyes,10,3XL
```

The import replaces that item's player list and sets its quantity and size
breakdown after confirmation. The production masterlist supports up to 30
players per item. Save the order to persist the imported data.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
