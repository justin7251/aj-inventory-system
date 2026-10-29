import { Component } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order } from '../../model/order.model';
import { ShopifyService } from '../../services/shopify.service';

@Component({
  standalone: false,
  templateUrl: './shopify-connector.component.html',
  styleUrls: ['./shopify-connector.component.scss'],
})
export class ShopifyConnectorComponent {
  orders: Order[] = [];
  isLoading = false;
  loaded = false;
  errorMessage = '';

  constructor(private connector: ShopifyService) {}

  async loadPreview(): Promise<void> {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.errorMessage = '';
    this.loaded = false;
    this.orders = [];
    try {
      this.orders = await firstValueFrom(this.connector.fetchNewShopifyOrders());
      this.loaded = true;
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Could not load the preview.';
    } finally {
      this.isLoading = false;
    }
  }
}
