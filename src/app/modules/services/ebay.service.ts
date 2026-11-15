import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Order, OrderItem } from '../model/order.model';
import { environment } from '../../../environments/environment';

// Interface for the raw order data structure from the mock eBay API
interface RawEbayOrder {
  ebayOrderId: string;
  buyerUsername: string;
  buyerShippingAddress: string;
  paymentMethod: string;
  shippingCost: number;
  orderDiscount: number;
  orderTotal: number;
  items: Array<{
    sku: string;
    productTitle: string;
    quantitySold: number;
    unitPrice: number;
    lineItemTotal: number;
  }>;
  orderDate: string; // ISO date string
}

@Injectable({
  providedIn: 'root'
})
export class EbayService {
  private ebayApiEndpoint = environment.ebayApiConfig?.endpoint;
  private mockDataUrl = environment.ebayApiConfig?.mockDataUrl; // For local mock data

  constructor(private http: HttpClient) {
    if (!this.ebayApiEndpoint && !this.mockDataUrl) {
      console.warn('EbayService: API endpoint or mockDataUrl is not configured in environment files.');
    }
  }

  // Preview only. No writes to the catalog, sales orders or packing queue.
  fetchNewEbayOrders(): Observable<Order[]> {
    if (this.mockDataUrl) {
      return this.http.get<RawEbayOrder[]>(this.mockDataUrl).pipe(
        map(rawOrders => rawOrders.map(rawOrder => this.transformRawOrderToAppOrder(rawOrder))),
        catchError(error => {
          console.error('Error fetching mock eBay orders:', error);
          return of([]); // Return empty array on error
        })
      );
    } else if (this.ebayApiEndpoint) {
      return this.http.get<RawEbayOrder[]>(`${this.ebayApiEndpoint}/new-orders`)
        .pipe(
          map(rawOrders => rawOrders.map(rawOrder => this.transformRawOrderToAppOrder(rawOrder))),
          catchError(error => {
            console.error('Error fetching eBay orders from API:', error);
            return of([]);
          })
        );
    } else {
      console.error('EbayService: No API endpoint or mock data URL configured. Returning empty array.');
      return of([]);
    }
  }

  /**
   * Placeholder for syncing product listings with eBay.
   * @param products - The products to sync.
   * @returns An Observable indicating success or failure.
   */
  syncProductListings(products: any[]): Observable<boolean> {
    return this.http.post<any>(`${this.ebayApiEndpoint}/products`, { products }).pipe(
      map(() => true),
      catchError(error => {
        console.error('Error syncing product listings with eBay:', error);
        return of(false);
      })
    );
  }

  /**
   * Placeholder for updating inventory levels on eBay.
   * @param inventoryUpdates - The inventory updates (e.g., SKU and new quantity).
   * @returns An Observable indicating success or failure.
   */
  updateInventory(inventoryUpdates: any[]): Observable<boolean> {
    return this.http.post<any>(`${this.ebayApiEndpoint}/inventory`, { inventoryUpdates }).pipe(
      map(() => true),
      catchError(error => {
        console.error('Error updating inventory on eBay:', error);
        return of(false);
      })
    );
  }

  /**
   * Transforms a raw order object from the eBay API format to the application's Order model.
   * @param rawOrder The raw order data from eBay.
   * @returns An Order object.
   */
  private transformRawOrderToAppOrder(rawOrder: RawEbayOrder): Order {
    const orderItems: OrderItem[] = rawOrder.items.map(item => ({
      product_no: item.sku, // Maps eBay SKU to our product_no
      product_name: item.productTitle,
      quantity: item.quantitySold,
      item_cost: item.unitPrice,
    }));

    return {
      id: rawOrder.ebayOrderId, // Use eBay's order ID as the external ID
      user_id: 'ebay_integration',
      ebayOrderNumber: rawOrder.ebayOrderId,
      channel: 'eBay',
      customer_name: rawOrder.buyerUsername,
      // Telephone might not be directly available or might need parsing
      telephone: 0, // Placeholder - adjust if available from eBay API
      delivery_address: rawOrder.buyerShippingAddress,
      payment_type: rawOrder.paymentMethod,
      items: orderItems,
      delivery_cost: rawOrder.shippingCost,
      discount: rawOrder.orderDiscount,
      total_cost: rawOrder.orderTotal,
      created_date: new Date(rawOrder.orderDate).toISOString(), // Convert to ISO string or Timestamp
      // Other fields like totalEarnings will be calculated by ItemService
    };
  }

}
