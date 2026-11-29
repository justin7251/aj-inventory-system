# AJ Inventory System

AJ Inventory System is an Angular and Firebase app for managing a product catalog, tracking sales orders, packing items, and recording stock receipts.

## Run locally

Use Node 22.12 or later on the 22.x line, or Node 24 or newer. Verification used Node 24. Install dependencies with `npm ci` and start the development server with `npm start`. Open `http://localhost:4200` and sign in with an account for the configured Firebase project. The local app uses that project. The smoke test below uses isolated test data.

## Verify changes

- Build for production with `npm run build -- --configuration production`.
- Run browser unit tests with `npm test -- --watch=false --browsers=ChromeHeadless`.
- Run `npm run test:inventory` with the Firebase CLI and Java installed. It starts local Auth and Firestore emulators and checks account isolation, order creation and editing, stock adjustments, and concurrent attempts to pack the same item.

## Development dependencies

Keep `package-lock.json` and `tools/karma-glob` together when installing dependencies in CI. Karma 6 and rimraf 3 expect the older glob callback API and file metadata. The local adapter provides those interfaces using glob 15. Remove the adapter and the glob 7 override once the test runner no longer needs them.

The overrides for tar, css-what, uuid, glob and minimatch address advisories in the Angular 20 development tools. The patched tar package requires Node 22 or newer. After updating those tools, check `npm ls --all` and `npm audit`, then run the production build and browser tests above.

## Inventory workflow

1. Add a product and its starting quantity from Inventory.
2. Create an order using products in the catalog. Saving the order creates its packing items.
3. Mark an item as packed to deduct its quantity from stock. Stock must be available to pack an item.
4. Record incoming stock from the Packing screen. The adjustment and receipt are saved together.

### Recording eBay sales

Enter the eBay order number when creating a sale. Use one order for all items in that purchase. The Sales Orders and Packing screens show the reference, and the dashboard groups these sales under eBay. The reference is fixed once saved. Leave it blank for a direct sale.

The app prevents two submissions from reserving the same trimmed eBay number or SKU within one account. SKU matching is case-sensitive. For restocks, use Packing instead of creating another product. Check existing sales recorded without a reference manually before entering them again.

Enter the unit selling price before the order discount. The customer total includes delivery and subtracts the discount once. Merchandise earnings subtract the discount and the saved product costs. They exclude delivery charges, postage expenses, marketplace fees and taxes. They are not a net payout.

The eBay preview does not import sales or update listings. Marketplace previews display sample orders. Shipping and accounting connectors are demo screens.

## Existing Firebase data

The rules and queries use the `userId` field on documents in `products`, `orders`, `packingQueue`, `restock`, and `records`. This is the Firebase Authentication UID that owns the record. The repository uses per-account access.

Before deploying these rules to an existing Firebase project, back up the data and use an administrator-owned migration to assign verified owner UIDs to older documents that lack `userId`. Use business records to determine the owner of each document, including the product and packing records associated with an order. Preserve legacy fields such as `user_id` for historical reference. If stock is shared across accounts, define the workspace membership model before deploying these per-account rules.

The new app writes reservation documents under `users/{uid}/inventoryKeys`. Deploy the matching Firestore rules before releasing the updated app. Test both together in staging. Retire older clients because they can still write without reserving keys. Check existing products for duplicate SKUs and reconcile them against pending packing rows before rollout. No products or historical orders are automatically merged.

Shipping an older order without `packingItemIds` discovers its account-owned packing rows by order ID and saves their IDs. For already completed orders, verify any missing links and status against shipment records during migration. Do not replay packing to repair a link.

Older sales without `unitCostAtSale` retain their recorded earnings on contact edits. For those lines, reports estimate item costs from the catalog and changing the items can capture today's cost. Backfill verified historical unit costs from source records when available.
