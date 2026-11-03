import { Injectable } from '@angular/core';
import { InventoryDataService } from './inventory-data.service';

export interface ItemRecordData {
  name: string;
  product_no: string;
  cost: number;
  selling_price: number;
}

@Injectable({ providedIn: 'root' })
export class ItemService {
  constructor(private inventory: InventoryDataService) {}

  addRecord(value: ItemRecordData) {
    const { name, product_no, cost, selling_price } = value;
    return this.inventory.addRecord({ name, product_no, cost, selling_price });
  }
}
