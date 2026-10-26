import { Injectable } from '@angular/core';
import { Firestore, addDoc, collection, deleteDoc, doc, getDocs, increment, runTransaction, serverTimestamp, updateDoc, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { Product } from '../model/product.model';
import { InventoryDataService } from './inventory-data.service';

export interface ProductRestockData {
  product_no: string;
  product_name: string;
  color?: string;
  quantity: number;
  price: number;
  product_type?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private firestore: Firestore, private inventoryData: InventoryDataService) {}

  async addProduct(product: Product) {
    const userId = await this.inventoryData.requireUserId();
    const { id, ...fields } = product;
    const productNo = product.product_no.trim();
    const name = product.product_name.trim();
    const quantity = Number(product.quantity);
    const price = Number(product.price);
    const costPrice = Number(product.costPrice ?? 0);
    if (!productNo || !name || !Number.isSafeInteger(quantity) || quantity < 0 ||
        !Number.isFinite(price) || price < 0 || !Number.isFinite(costPrice) || costPrice < 0) {
      throw new Error('Enter a valid SKU, name, whole stock quantity, and nonnegative prices.');
    }
    return addDoc(collection(this.firestore, 'products'), {
      ...fields,
      userId,
      product_no: productNo,
      product_name: name,
      quantity,
      price,
      costPrice,
      created_date: serverTimestamp(),
    });
  }

  async updateProductUponRestock(stock: ProductRestockData) {
    const userId = await this.inventoryData.requireUserId();
    const products = await getDocs(this.inventoryData.ownedQuery('products', userId, where('product_no', '==', stock.product_no)));
    const product = products.docs[0];
    if (product) {
      return updateDoc(product.ref, {
        quantity: increment(Number(stock.quantity)),
        costPrice: Number(stock.price),
      });
    }

    return this.addProduct({
      ...stock,
      color: stock.color ?? '',
      product_type: stock.product_type ?? '',
      costPrice: Number(stock.price),
      price: Number(stock.price) * 1.2,
    });
  }

  async addStock(sku: string, quantity: number): Promise<void> {
    if (!sku.trim() || !Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new Error('Enter a product SKU and a positive whole quantity.');
    }
    const userId = await this.inventoryData.requireUserId();
    const products = await getDocs(this.inventoryData.ownedQuery('products', userId, where('product_no', '==', sku.trim())));
    if (products.size !== 1) {
      throw new Error('The SKU must match exactly one catalog product.');
    }
    const productRef = products.docs[0].ref;
    const restockRef = doc(collection(this.firestore, 'restock'));
    await runTransaction(this.firestore, async transaction => {
      const product = await transaction.get(productRef);
      const data = product.data();
      const stock = Number(data?.quantity);
      if (!data || data.deleted || !Number.isSafeInteger(stock) || !Number.isSafeInteger(stock + quantity)) {
        throw new Error('The product or its stock count is unavailable.');
      }
      transaction.update(productRef, { quantity: stock + quantity });
      transaction.set(restockRef, {
        userId,
        product_no: data.product_no,
        product_name: data.product_name,
        quantity,
        price: Number(data.costPrice) || 0,
        created_date: serverTimestamp(),
      });
    });
  }

  getAllProducts(): Observable<Product[]> {
    return this.inventoryData.list<Product>('products');
  }

  getLowStockProducts(threshold: number): Observable<Product[]> {
    return this.inventoryData.list<Product>('products', where('quantity', '<=', threshold));
  }

  deleteProduct(collectionName: string, id: string): Promise<void> {
    return deleteDoc(doc(this.firestore, collectionName, id));
  }
}
