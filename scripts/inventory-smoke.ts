import '@angular/compiler';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer, getFirestore, terminate, updateDoc } from 'firebase/firestore';
import { filter, firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../src/app/services/auth.service';
import { InventoryDataService } from '../src/app/modules/services/inventory-data.service';
import { OrderService } from '../src/app/modules/services/order.service';
import { PackingQueueService } from '../src/app/modules/services/packing-queue.service';
import { ProductService } from '../src/app/modules/services/product.service';

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!authHost || !firestoreHost || !/^127\.0\.0\.1:\d+$/.test(authHost) || !/^127\.0\.0\.1:\d+$/.test(firestoreHost)) {
  throw new Error('Run this smoke test with local Firebase Auth and Firestore emulators.');
}

const app = initializeApp({ projectId: 'demo-aj-inventory', apiKey: 'demo-key' });
const auth = getAuth(app);
const firestore = getFirestore(app);
connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
connectFirestoreEmulator(firestore, '127.0.0.1', Number(firestoreHost.split(':')[1]));
const session = new AuthService(auth);
const inventory = new InventoryDataService(firestore, session);
const products = new ProductService(firestore, inventory);
const packing = new PackingQueueService(firestore, inventory);
const orders = new OrderService(firestore, inventory, packing);
try {
  await createUserWithEmailAndPassword(auth, 'owner@example.test', 'smoke-password');
  const product = await products.addProduct({ product_no: 'SKU1', product_name: 'Sample', quantity: 5, price: 7, costPrice: 3, color: 'Blue', product_type: '' });
  const fields = { user_id: 'form', customer_name: 'Smoke Test', telephone: 5551234, delivery_address: 'Test address', payment_type: 'Cash', delivery_cost: 0, discount: 0, total_cost: 14, items: [{ product_no: 'SKU1', quantity: 2, item_cost: 7 }] };
  await assert.rejects(orders.createOrder({ ...fields, items: [{ product_no: 'missing', quantity: 1, item_cost: 7 }] }), /catalog/);
  const order = await orders.createOrder(fields);
  await orders.updateOrder(order.id, { ...fields, items: [{ ...fields.items[0], quantity: 3 }] });
  const [row] = await firstValueFrom(packing.getAllPackingItems().pipe(filter(rows => rows.length === 1 && rows[0].quantityToPack === 3), timeout(5000)));
  assert.equal(row.orderId, order.id);
  assert.equal(row.quantityToPack, 3);
  await Promise.all([packing.updatePackingItemStatus(row.id, 'packed'), packing.updatePackingItemStatus(row.id, 'packed')]);
  assert.equal((await getDocFromServer(product)).data().quantity, 2);
  await assert.rejects(orders.updateOrder(order.id, fields), /packing has started/);
  assert.equal((await getDocFromServer(order)).data().status, 'Processing');
  await packing.updatePackingItemStatus(row.id, 'shipped');
  assert.equal((await getDocFromServer(order)).data().status, 'Shipped');
  await products.addStock('SKU1', 4);
  assert.equal((await getDocFromServer(product)).data().quantity, 6);
  const removableOrder = await orders.createOrder(fields);
  await orders.deleteOrder('orders', removableOrder.id);
  const owner = await inventory.requireUserId();
  assert.equal((await getDocsFromServer(inventory.ownedQuery('packingQueue', owner))).size, 1);
  await signOut(auth);
  await createUserWithEmailAndPassword(auth, 'other@example.test', 'smoke-password');
  await assert.rejects(getDocFromServer(product), { code: 'permission-denied' });
  await assert.rejects(updateDoc(doc(firestore, 'orders', order.id), { total_cost: 0 }), { code: 'permission-denied' });
  const otherUser = await inventory.requireUserId();
  assert.equal((await getDocsFromServer(inventory.ownedQuery('products', otherUser))).size, 0);
  console.log('Firestore smoke passed: owner isolation, catalog, order edits, concurrent packing, shipping, restock and deletion.');
} finally {
  await terminate(firestore);
  await deleteApp(app);
}
