import { Injectable } from '@angular/core';
import { DocumentReference, Firestore, collection, doc, docData, getDocs, runTransaction, serverTimestamp, where, writeBatch } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { Order, OrderItem } from '../model/order.model';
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

  async createOrder(order: Order): Promise<DocumentReference<Order>> {
    const userId = await this.inventoryData.requireUserId();
    const products = await this.getCatalog(userId, order.items);
    const items = this.validateItems(order.items);
    const orderRef = doc(collection(this.firestore, 'orders'));
    const batch = writeBatch(this.firestore);
    const packingItemIds = this.getQuantities(items).map(([sku, quantity]) => {
      const product = this.requireProduct(products, sku);
      return this.packingQueue.stageItem(batch, userId, {
        orderId: orderRef.id,
        ...(order.id ? { externalOrderId: order.id } : {}),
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

    const { id, ...fields } = order;
    batch.set(orderRef, {
      ...fields,
      items,
      userId,
      packingItemIds,
      totalEarnings: this.calculateEarnings(items, products),
      created_date: serverTimestamp(),
    });
    await batch.commit();
    return orderRef as DocumentReference<Order>;
  }

  async updateOrder(id: string, value: Partial<Order>): Promise<void> {
    const userId = await this.inventoryData.requireUserId();
    const orderRef = doc(this.firestore, 'orders', id);
    const legacyIds = await this.packingQueue.legacyPackingIds(orderRef, userId);
    const products = value.items ? await this.getCatalog(userId, value.items) : undefined;

    await runTransaction(this.firestore, async transaction => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order no longer exists.');
      }
      const current = orderSnap.data() as Order & { packingItemIds?: string[] };
      const { id, ...fields } = value;
      const updated = { ...current, ...fields };
      const items = fields.items ? this.validateItems(fields.items) : current.items;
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

      transaction.update(orderRef, {
        ...fields,
        ...(fields.items ? { items, totalEarnings: this.calculateEarnings(items, products) } : {}),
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

  private calculateEarnings(items: OrderItem[], products: Map<string, Product>): number {
    return items.reduce((total, item) => {
      const cost = Number(products.get(item.product_no)?.costPrice) || 0;
      return total + (item.item_cost - cost) * item.quantity;
    }, 0);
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
