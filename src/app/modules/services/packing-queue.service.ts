import { Injectable } from '@angular/core';
import { Firestore, DocumentReference, DocumentData, collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, updateDoc, where, writeBatch } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { PackingItem, PackingStatus } from '../model/packing-item.model';
import { InventoryDataService } from './inventory-data.service';

export type NewPackingItem = Omit<PackingItem, 'id' | 'creationDate' | 'lastUpdateDate'>;

@Injectable({ providedIn: 'root' })
export class PackingQueueService {
  constructor(private firestore: Firestore, private inventoryData: InventoryDataService) {}

  async addItemToPackingQueue(item: NewPackingItem): Promise<DocumentReference<PackingItem>> {
    const userId = await this.inventoryData.requireUserId();
    const batch = writeBatch(this.firestore);
    const reference = this.stageItem(batch, userId, item);
    await batch.commit();
    return reference;
  }

  stageItem(batch: { set(ref: DocumentReference, fields: DocumentData): unknown }, userId: string, item: NewPackingItem): DocumentReference<PackingItem> {
    const reference = doc(collection(this.firestore, 'packingQueue'));
    batch.set(reference, {
      ...item,
      userId,
      status: item.status || 'pending',
      creationDate: serverTimestamp(),
      lastUpdateDate: serverTimestamp(),
    });
    return reference as DocumentReference<PackingItem>;
  }

  getPendingPackingItems(): Observable<PackingItem[]> {
    return this.inventoryData.list<PackingItem>('packingQueue', where('status', '==', 'pending')).pipe(
      map(items => items.sort((a, b) => this.creationTime(a) - this.creationTime(b)))
    );
  }

  getAllPackingItems(): Observable<PackingItem[]> {
    return this.inventoryData.list<PackingItem>('packingQueue').pipe(
      map(items => items.sort((a, b) => this.creationTime(b) - this.creationTime(a)))
    );
  }

  private creationTime(item: PackingItem): number {
    return item.creationDate?.toMillis() ?? 0;
  }

  async legacyPackingIds(orderRef: DocumentReference, userId: string): Promise<string[]> {
    const order = await getDoc(orderRef);
    if (!order.exists() || order.data().packingItemIds?.length) return [];
    const items = await getDocs(this.inventoryData.ownedQuery('packingQueue', userId, where('orderId', '==', orderRef.id)));
    return items.docs.map(item => item.id);
  }

  async updatePackingItemStatus(itemId: string, status: PackingStatus): Promise<void> {
    const itemRef = doc(this.firestore, 'packingQueue', itemId);
    let legacyIds: string[] = [];
    if (status === 'shipped') {
      const row = await getDoc(itemRef);
      if (!row.exists()) throw new Error('Packing item no longer exists.');
      const orderRef = doc(this.firestore, 'orders', row.data().orderId);
      legacyIds = await this.legacyPackingIds(orderRef, await this.inventoryData.requireUserId());
    }
    const productRef = status === 'packed' ? await this.findProductForPacking(itemRef) : undefined;

    await runTransaction(this.firestore, async transaction => {
      const snapshot = await transaction.get(itemRef);
      if (!snapshot.exists()) {
        throw new Error('Packing item no longer exists.');
      }
      const item = snapshot.data() as PackingItem;
      if (item.status === status) {
        return;
      }

      if (item.status === 'shipped' || (item.status === 'packed' && status !== 'shipped')) {
        throw new Error('Packed items can only move to shipped. Shipped items are final.');
      }

      const timestamps = { lastUpdateDate: serverTimestamp() };
      const orderRef = doc(this.firestore, 'orders', item.orderId);
      const order = status === 'packed' || status === 'shipped' ? await transaction.get(orderRef) : undefined;
      const linked = order?.data()?.packingItemIds;
      const siblingIds: string[] = linked?.length ? linked : legacyIds;
      if (status === 'shipped' && !siblingIds.includes(itemId)) {
        throw new Error('Check the packing items linked to this order before shipping.');
      }
      const siblings = status === 'shipped' && siblingIds.includes(itemId)
        ? await Promise.all(siblingIds.filter(id => id !== itemId).map(id =>
            transaction.get(doc(this.firestore, 'packingQueue', id))))
        : undefined;
      if (status === 'packed') {
        if (item.status !== 'pending' && item.status !== 'on_hold') {
          throw new Error('Only pending or held items can be packed.');
        }
        if (!productRef || !Number.isSafeInteger(item.quantityToPack) || item.quantityToPack <= 0) {
          throw new Error('Packing requires a catalog product and a positive whole quantity.');
        }
        const product = await transaction.get(productRef);
        const stock = Number(product.data()?.quantity);
        if (!order.exists() || !product.exists() || product.data()?.deleted || product.data()?.product_no !== item.productId ||
            (item.catalogProductId && item.catalogProductId !== productRef.id)) {
          throw new Error('The original order or catalog product is unavailable.');
        }
        if (!Number.isSafeInteger(stock) || stock < item.quantityToPack) {
          throw new Error('There is insufficient stock to pack this item.');
        }
        transaction.update(productRef, { quantity: stock - item.quantityToPack });
        transaction.update(itemRef, { ...timestamps, status, packedDate: serverTimestamp() });
        if (order.data().status === 'Pending' || !order.data().status) {
          transaction.update(orderRef, { status: 'Processing', update_date: serverTimestamp() });
        }
        return;
      }

      if (status === 'shipped' && item.status !== 'packed') {
        throw new Error('Pack this item before marking it shipped.');
      }
      if (siblings && !linked?.length) transaction.update(orderRef, { packingItemIds: siblingIds });
      if (siblings?.every(sibling => sibling.data()?.status === 'shipped') && order.data().status !== 'Delivered') {
        transaction.update(orderRef, { status: 'Shipped', update_date: serverTimestamp() });
      }
      transaction.update(itemRef, status === 'shipped'
        ? { ...timestamps, status, shippedDate: serverTimestamp() }
        : { ...timestamps, status });
    });
  }

  updatePackingItem(itemId: string, updates: Pick<Partial<PackingItem>, 'notes' | 'priority' | 'packerAssigned'>): Promise<void> {
    return updateDoc(doc(this.firestore, 'packingQueue', itemId), {
      ...(updates.notes === undefined ? {} : { notes: updates.notes }),
      ...(updates.priority === undefined ? {} : { priority: updates.priority }),
      ...(updates.packerAssigned === undefined ? {} : { packerAssigned: updates.packerAssigned }),
      lastUpdateDate: serverTimestamp(),
    });
  }

  private async findProductForPacking(itemRef: DocumentReference): Promise<DocumentReference | undefined> {
    const snapshot = await getDoc(itemRef);
    const item = snapshot.data() as PackingItem | undefined;
    if (!item || item.status === 'packed') {
      return undefined;
    }
    if (item.catalogProductId) {
      return doc(this.firestore, 'products', item.catalogProductId);
    }
    const userId = await this.inventoryData.requireUserId();
    const products = await getDocs(this.inventoryData.ownedQuery('products', userId, where('product_no', '==', item.productId)));
    if (products.size !== 1) {
      throw new Error('This packing item must match exactly one catalog product.');
    }
    return products.docs[0].ref;
  }
}
