import { Injectable } from '@angular/core';
import { Firestore, addDoc, collection, serverTimestamp } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { Restock } from '../model/restock.model';
import { InventoryDataService } from './inventory-data.service';

@Injectable({ providedIn: 'root' })
export class RestockService {
  constructor(private firestore: Firestore, private inventoryData: InventoryDataService) {}

  async addRestockTransaction(stock: Restock) {
    const userId = await this.inventoryData.requireUserId();
    return addDoc(collection(this.firestore, 'restock'), {
      ...stock,
      userId,
      quantity: Number(stock.quantity),
      price: Number(stock.price),
      created_date: serverTimestamp(),
    });
  }

  getRestockHistory(): Observable<Restock[]> {
    return this.inventoryData.list<Restock>('restock');
  }
}
