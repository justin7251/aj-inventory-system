import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Restock } from '../model/restock.model';
import { InventoryDataService } from './inventory-data.service';

@Injectable({ providedIn: 'root' })
export class RestockService {
  constructor(private inventoryData: InventoryDataService) {}

  getRestockHistory(): Observable<Restock[]> {
    return this.inventoryData.list<Restock>('restock');
  }
}
