import { Component } from '@angular/core';
import { Observable, catchError, of } from 'rxjs';
import { PackingItem, PackingStatus } from '../../model/packing-item.model';
import { PackingQueueService } from '../../services/packing-queue.service';
import { MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ProductService } from '../../services/product.service';

@Component({
  
  standalone: false,
  templateUrl: './packing-list.component.html',
  styleUrls: ['./packing-list.component.scss']
})
export class PackingListComponent {
  packingItems$: Observable<PackingItem[]>;
  displayedColumns: string[] = [
    'creationDate',
    'orderId',
    'productName',
    'quantityToPack',
    'customerName',
    'status',
    'actions'
  ];

  loadError = false;
  sku = '';
  quantity = 1;
  addingStock = false;

  constructor(
    private packingQueueService: PackingQueueService,
    private snackBar: MatSnackBar,
    private products: ProductService
  ) {
    this.packingItems$ = this.packingQueueService.getAllPackingItems().pipe(
      catchError(() => {
        this.loadError = true;
        return of([]);
      })
    );
  }

  availableStatuses(status: PackingStatus): PackingStatus[] {
    switch (status) {
      case 'packed': return ['packed', 'shipped'];
      case 'shipped': return ['shipped'];
      case 'cancelled': return ['cancelled', 'pending'];
      default: return ['pending', 'packed', 'on_hold', 'cancelled'];
    }
  }

  async addStock(): Promise<void> {
    if (this.addingStock) {
      return;
    }
    this.addingStock = true;
    try {
      await this.products.addStock(this.sku, this.quantity);
      this.showMessage('Stock added for ' + this.sku.trim() + '.');
      this.sku = '';
      this.quantity = 1;
    } catch (error) {
      this.showError(error instanceof Error ? error.message : 'Could not add stock.');
    } finally {
      this.addingStock = false;
    }
  }

  async updateStatus(item: PackingItem, newStatus: PackingStatus, select?: MatSelect): Promise<void> {
    if (!item.id) {
      this.showError('Item ID is missing, cannot update status.');
      return;
    }
    if (item.status === newStatus) {
        this.showMessage(`Item is already ${newStatus}.`);
        return;
    }

    try {
      await this.packingQueueService.updatePackingItemStatus(item.id, newStatus);
      this.showMessage(`Item ${item.productName} (Order: ${item.orderId}) status updated to ${newStatus}.`);
    } catch (error: any) {
      if (select) {
        select.value = item.status;
      }
      this.showError(`Failed to update status for item ${item.productName}: ${error.message || error}`);
      console.error('Error updating packing item status:', error);
    }
  }

  // Helper to show a Material Snack Bar message
  private showMessage(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar'] // You might need to define this style globally
    });
  }

}

