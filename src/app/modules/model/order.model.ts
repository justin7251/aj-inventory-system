import { Timestamp } from '@angular/fire/firestore';

export interface OrderItem {
  product_no: string;
  product_name?: string; // Or ensure it's always present
  quantity: number;
  item_cost: number; // Unit selling price
  unitCostAtSale?: number;
  catalogProductId?: string;
}

export interface Order {
	id?: string; // Changed from $key, to align with idField usage
	user_id?: string;
  userId?: string;
	customer_name: string;
	telephone: string | number;
	delivery_address: string;
	payment_type: string;
	items: OrderItem[]; // Typed items array
	delivery_cost: number;
	discount: number;
	total_cost: number;
	totalEarnings?: number;
  status?:  string;
  channel?: string;
  ebayOrderNumber?: string;
  packingItemIds?: string[];
	// Firestore typically returns Timestamps. Allow string for flexibility if parsing from other sources.
	update_date?: Timestamp | Date | string;
	created_date?: Timestamp | Date | string;
	deleted_date?: Timestamp | Date | string;
	deleted?: boolean; // Make optional if not always present

	// Shipping properties
	shippingCarrier?: string;
	shippingServiceLevel?: string;
	shippingCost?: number;
	trackingNumber?: string;
	shippoTransactionId?: string;
	labelUrl?: string;
	estimatedDeliveryDate?: Date;
}

export type CreateOrderInput = Pick<Order, 'customer_name' | 'telephone' | 'delivery_address' |
  'payment_type' | 'items' | 'delivery_cost' | 'discount'> &
  Partial<Pick<Order, 'id' | 'total_cost' | 'ebayOrderNumber' | 'channel'>>;

export type UpdateOrderInput = Partial<Omit<CreateOrderInput, 'id' | 'channel' | 'ebayOrderNumber'>>;
