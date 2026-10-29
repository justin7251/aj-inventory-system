import { Component } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order } from '../../model/order.model';
import { AmazonService } from '../../services/amazon.service';

@Component({
  standalone: false,
  templateUrl: './amazon-connector.component.html',
  styleUrls: ['./amazon-connector.component.scss'],
})
export class AmazonConnectorComponent {
  orders: Order[] = [];
  isLoading = false;
  loaded = false;
  errorMessage = '';

  constructor(private connector: AmazonService) {}

  async loadPreview(): Promise<void> {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.errorMessage = '';
    this.loaded = false;
    this.orders = [];
    try {
      this.orders = await firstValueFrom(this.connector.fetchNewAmazonOrders());
      this.loaded = true;
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Could not load the preview.';
    } finally {
      this.isLoading = false;
    }
  }
}
