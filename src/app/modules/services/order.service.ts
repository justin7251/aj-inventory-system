import { Injectable } from '@angular/core';
import { DocumentReference, Firestore, collection, doc, docData, getDocs, runTransaction, serverTimestamp, where } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { orderTotals } from './order-totals';
import { CreateOrderInput, UpdateOrderInput, Order, OrderItem } from '../model/order.model';
import { PackingItem } from '../model/packing-item.model';
import { Product } from '../model/product.model';
import { InventoryDataService } from './inventory-data.service';
import { PackingQueueService } from './packing-queue.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(
    private firestore: Firestore,
    private inventoryData: InventoryDataService,
    private packingQueue: PackingQueueService
  ) {}

  async getProductCostMap(items: OrderItem[]): Promise<Map<string, number>> {
    const userId = await this.inventoryData.requireUserId();
    const products = await this.getCatalog(userId, items);
    return new Map(Array.from(products, ([sku, product]) => [sku, Number(product.costPrice) || 0]));
  }

  async createOrder(order: CreateOrderInput): Promise<DocumentReference<Order>> {
    const userId = await this.inventoryData.requireUserId();
    const lines = this.validateItems(order.items);
    const products = await this.getCatalog(userId, lines);
    const items = this.snapshotCosts(lines, products);
    const orderRef = doc(collection(this.firestore, 'orders'));
    const ebay = order.ebayOrderNumber?.trim();
    const key = ebay ? this.inventoryData.key(userId, 'ebay', ebay) : undefined;
    const totals = this.totals(items, order.delivery_cost, order.discount);

    await runTransaction(this.firestore, async transaction => {
      if (key && (await transaction.get(key)).exists()) {
        throw new Error('This eBay order number has already been recorded.');
      }
      if (key) transaction.set(key, { orderId: orderRef.id });
      const packingItemIds = this.getQuantities(items).map(([sku, quantity]) => {
        const product = this.requireProduct(products, sku);
        const externalOrderId = ebay || order.id;
        return this.packingQueue.stageItem(transaction, userId, {
          orderId: orderRef.id,
          ...(externalOrderId ? { externalOrderId } : {}),
          productId: sku,
          catalogProductId: product.id,
          productName: product.product_name,
          quantityToPack: quantity,
          warehouseId: '',
          status: 'pending',
          customerName: order.customer_name,
          deliveryAddress: order.delivery_address,
        }).id;
      });
      transaction.set(orderRef, {
        ...this.editableFields(order), ...totals, items, userId, packingItemIds,
        ...(ebay ? { ebayOrderNumber: ebay, channel: 'eBay' } : { channel: order.channel || 'Direct Store' }),
        status: 'Pending', created_date: serverTimestamp(),
      });
    });
    return orderRef as DocumentReference<Order>;
  }

  async updateOrder(id: string, value: UpdateOrderInput): Promise<void> {
    const userId = await this.inventoryData.requireUserId();
    const orderRef = doc(this.firestore, 'orders', id);
    const legacyIds = await this.packingQueue.legacyPackingIds(orderRef, userId);
    const lines = value.items && this.validateItems(value.items);
    const products = lines ? await this.getCatalog(userId, lines) : new Map<string, Product>();

    await runTransaction(this.firestore, async transaction => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order no longer exists.');
      }
      const current = orderSnap.data() as Order;
      const fields = this.editableFields({ ...current, ...value });
      const updated = { ...current, ...fields };
      const items = lines ?? current.items;
      const quantities = this.getQuantities(items);
      const currentQuantities = this.getQuantities(current.items);
      const packingChanged = JSON.stringify(quantities) !== JSON.stringify(currentQuantities);
      const metadataChanged = updated.customer_name !== current.customer_name || updated.delivery_address !== current.delivery_address;
      let packingItemIds = current.packingItemIds?.length ? current.packingItemIds : legacyIds;

      if (packingChanged || metadataChanged) {
        const packing = await Promise.all(packingItemIds.map(itemId =>
          transaction.get(doc(this.firestore, 'packingQueue', itemId))
        ));
        const active = packing.filter(item => item.exists());
        if (packingChanged) {
          if (active.some(item => ['packed', 'shipped'].includes(item.data().status))) {
            throw new Error('Order quantities cannot change after packing has started.');
          }
          active.forEach(item => transaction.delete(item.ref));
          packingItemIds = quantities.map(([sku, quantity]) => {
            const product = this.requireProduct(products, sku);
            return this.packingQueue.stageItem(transaction, userId, {
              orderId: orderRef.id,
              ...(current.ebayOrderNumber ? { externalOrderId: current.ebayOrderNumber } : {}),
              productId: sku,
              catalogProductId: product.id,
              productName: product.product_name,
              quantityToPack: quantity,
              warehouseId: '',
              status: 'pending',
              customerName: updated.customer_name,
              deliveryAddress: updated.delivery_address,
            }).id;
          });
        } else {
          for (const item of active) {
            if (!['packed', 'shipped'].includes(item.data().status)) {
              transaction.update(item.ref, {
                customerName: updated.customer_name,
                deliveryAddress: updated.delivery_address,
                lastUpdateDate: serverTimestamp(),
              });
            }
          }
        }
      }

      const repriced = packingChanged || items.some((line, index) =>
        line.product_no !== current.items[index]?.product_no || line.item_cost !== current.items[index]?.item_cost ||
        line.quantity !== current.items[index]?.quantity) || items.length !== current.items.length;
      const chargesChanged = fields.discount !== current.discount || fields.delivery_cost !== current.delivery_cost;
      const saleItems = repriced ? this.snapshotCosts(items, products, current.items) : current.items;
      const totals = this.totals(saleItems, fields.delivery_cost, fields.discount);
      // Legacy sales may only have an aggregate profit. Never substitute today's costs for a contact edit.
      if (!repriced && chargesChanged && current.totalEarnings != null && saleItems.some(line => line.unitCostAtSale == null)) {
        totals.totalEarnings = Math.round((current.totalEarnings + (current.discount || 0) - fields.discount) * 100) / 100;
      }
      transaction.update(orderRef, {
        ...fields,
        ...(repriced ? { items: saleItems } : {}),
        ...(repriced || chargesChanged ? totals : {}),
        packingItemIds,
        update_date: serverTimestamp(),
      });
    });
  }

  getAllOrders(): Observable<Order[]> {
    return this.inventoryData.list<Order>('orders').pipe(
      map(orders => orders.sort((a, b) => this.orderTime(a) - this.orderTime(b)))
    );
  }

  getOrderById(id: string): Observable<Order> {
    return docData(doc(this.firestore, 'orders', id), { idField: 'id' }) as Observable<Order>;
  }

  async deleteOrder(_collectionName: string, id: string): Promise<void> {
    const userId = await this.inventoryData.requireUserId();
    const orderRef = doc(this.firestore, 'orders', id);
    const legacyIds = await this.packingQueue.legacyPackingIds(orderRef, userId);

    await runTransaction(this.firestore, async transaction => {
      const order = await transaction.get(orderRef);
      if (!order.exists()) {
        return;
      }
      const packingItemIds: string[] = order.data().packingItemIds?.length ? order.data().packingItemIds : legacyIds;
      const packing = await Promise.all(packingItemIds.map(itemId =>
        transaction.get(doc(this.firestore, 'packingQueue', itemId))
      ));
      const existing = packing.filter(item => item.exists());
      if (existing.some(item => ['packed', 'shipped'].includes((item.data() as PackingItem).status))) {
        throw new Error('Orders with packed or shipped items are kept in the order history.');
      }
      const ebay = order.data().ebayOrderNumber;
      if (ebay) {
        const key = this.inventoryData.key(userId, 'ebay', ebay);
        if ((await transaction.get(key)).data()?.orderId === id) transaction.delete(key);
      }
      existing.forEach(item => transaction.delete(item.ref));
      transaction.delete(orderRef);
    });
  }

  private async getCatalog(userId: string, items: OrderItem[]): Promise<Map<string, Product>> {
    const skus = Array.from(new Set(items.map(item => item.product_no)));
    const queries: ReturnType<InventoryDataService['ownedQuery']>[] = [];
    for (let i = 0; i < skus.length; i += 30) {
      queries.push(this.inventoryData.ownedQuery('products', userId, where('product_no', 'in', skus.slice(i, i + 30))));
    }
    const results = await Promise.all(queries.map(q => getDocs(q)));
    const catalog = new Map<string, Product>();
    for (const snapshot of results.flatMap(result => result.docs)) {
      const product = { ...snapshot.data(), id: snapshot.id } as Product;
      if (product.deleted) continue;
      if (catalog.has(product.product_no)) {
        throw new Error('Multiple catalog products match SKU ' + product.product_no + '. Resolve duplicates before ordering.');
      }
      catalog.set(product.product_no, product);
    }
    return catalog;
  }

  private requireProduct(products: Map<string, Product>, sku: string): Product {
    const product = products.get(sku);
    if (!product) {
      throw new Error('Add product ' + sku + ' to the catalog before creating an order for it.');
    }
    return product;
  }

  private validateItems(items: OrderItem[] = []): OrderItem[] {
    if (!items.length) {
      throw new Error('Add at least one item to the order.');
    }
    return items.map(item => {
      const quantity = Number(item.quantity);
      const itemCost = Number(item.item_cost);
      if (!item.product_no || !Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isFinite(itemCost) || itemCost < 0) {
        throw new Error('Each order item needs a product, a positive whole quantity, and a valid unit price.');
      }
      return { ...item, quantity, item_cost: itemCost };
    });
  }

  private getQuantities(items: OrderItem[] = []): [string, number][] {
    const quantities = new Map<string, number>();
    for (const item of items) {
      quantities.set(item.product_no, (quantities.get(item.product_no) ?? 0) + Number(item.quantity));
    }
    return Array.from(quantities).sort(([a], [b]) => a.localeCompare(b));
  }

  private editableFields(order: CreateOrderInput) {
    const { customer_name, telephone, delivery_address, payment_type, delivery_cost, discount } = order;
    return { customer_name, telephone, delivery_address, payment_type, delivery_cost, discount };
  }

  private snapshotCosts(items: OrderItem[], products: Map<string, Product>, previous: OrderItem[] = []) {
    const prior = new Map(previous.map(line => [line.product_no, line]));
    return items.map(line => {
      const saved = prior.get(line.product_no);
      const product = products.get(line.product_no);
      if (saved?.catalogProductId && product && saved.catalogProductId !== product.id) {
        throw new Error('This SKU now belongs to a different product.');
      }
      return {
        ...line,
        catalogProductId: saved?.catalogProductId ?? this.requireProduct(products, line.product_no).id,
        unitCostAtSale: saved?.unitCostAtSale ?? Number(this.requireProduct(products, line.product_no).costPrice ?? 0),
      };
    });
  }

  private totals(items: OrderItem[], delivery: number, discount: number) {
    const totals = orderTotals(items, delivery, discount);
    if (![delivery, discount, totals.total_cost].every(n => Number.isFinite(n) && n >= 0) ||
        !Number.isFinite(totals.totalEarnings)) {
      throw new Error('Check delivery, discount and order amounts.');
    }
    return totals;
  }

  private orderTime(order: Order): number {
    const date = order.created_date;
    if (date && typeof date === 'object' && 'toMillis' in date) {
      return date.toMillis();
    }
    if (date instanceof Date) {
      return date.getTime() || 0;
    }
    return typeof date === 'string' ? Date.parse(date) || 0 : 0;
  }
}
