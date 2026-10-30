# AJ Inventory System

AJ Inventory System is an Angular and Firebase app for managing a product catalog, tracking sales orders, packing items, and recording stock receipts.

## Run locally

Install dependencies with `npm ci` and start the development server with `npm start`. Open `http://localhost:4200` and sign in with an account for the configured Firebase project. The local app uses that project. The smoke test below uses isolated test data.

## Verify changes

- Build for production with `npm run build -- --configuration production`.
- Run browser unit tests with `npm test -- --watch=false --browsers=ChromeHeadless`.
- Run `npm run test:inventory` with the Firebase CLI and Java installed. It starts local Auth and Firestore emulators and checks account isolation, order creation and editing, stock adjustments, and concurrent attempts to pack the same item.

## Inventory workflow

1. Add a product and its starting quantity from Inventory.
2. Create an order using products in the catalog. Saving the order creates its packing items.
3. Mark an item as packed to deduct its quantity from stock. Stock must be available to pack an item.
4. Record incoming stock from the Packing screen. The adjustment and receipt are saved together.

Marketplace previews display sample orders. Shipping and accounting connectors are demo screens.

## Existing Firebase data

The rules and queries use the `userId` field on documents in `products`, `orders`, `packingQueue`, `restock`, and `records`. This is the Firebase Authentication UID that owns the record. The repository uses per-account access.

Before deploying these rules to an existing Firebase project, back up the data and use an administrator-owned migration to assign verified owner UIDs to older documents that lack `userId`. Use business records to determine the owner of each document, including the product and packing records associated with an order. Preserve legacy fields such as `user_id` for historical reference. If stock is shared across accounts, define the workspace membership model before deploying these per-account rules.

Deploy the application and its matching Firestore rules together after validating the data in staging.
