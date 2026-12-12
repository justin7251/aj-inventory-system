import { Component } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ItemDialogComponent } from '../item-dialog/item-dialog.component';
import { OrderService } from '../services/order.service';
import { Order, OrderItem } from '../model/order.model';

@Component({
  selector:'app-order',standalone:false,
  templateUrl:'./order.component.html',styleUrls:['./order.component.scss']
})
export class OrderComponent {
  readonly columns = {
    customer:'Customer',reference:'Order number',date:'Date',status:'Status',total:'Total',earnings:'Earnings',
    payment:'Payment',delivery:'Delivery',discount:'Discount',telephone:'Phone',address:'Address',actions:'Actions'
  };
  readonly statuses = ['Pending','Processing','Shipped','Delivered'];
  rows: ReturnType<OrderComponent['toRow']>[] = [];
  loading = true;
  error = '';
  counts: Record<string,number> = {};
  get pendingCount() { return this.counts['Pending'] ?? 0; }

  constructor(private orders: OrderService, private dialog: MatDialog) {
    this.orders.getAllOrders().pipe(takeUntilDestroyed()).subscribe({
      next: orders => {
        this.loading = false;
        this.rows = orders.map(order => this.toRow(order)).reverse();
        this.counts = {};
        for (const row of this.rows) this.counts[row.status] = (this.counts[row.status] ?? 0) + 1;
      },
      error: () => { this.loading = false; this.error = 'Could not load orders. Try refreshing the page.'; }
    });
  }

  private toRow(order: Order) {
    const date = order.created_date;
    const created = date && (typeof date === 'object' && 'toDate' in date ? date.toDate() : new Date(date as string));
    return {
      id:order.id, customer:order.customer_name, reference:order.ebayOrderNumber || order.id,
      date:created && Number.isFinite(created.getTime()) ? created : null,
      status:order.status || 'Pending', total:order.total_cost, earnings:order.totalEarnings,
      payment:order.payment_type, delivery:order.delivery_cost, discount:order.discount,
      telephone:order.telephone, address:order.delivery_address, order,
      keywords:[order.channel, ...(order.items || []).map(item => item.product_no)].join(' ')
    };
  }

  openDialog(items: OrderItem[]) {
    this.dialog.open(ItemDialogComponent, {width:'600px',maxWidth:'94vw', data:items});
  }

  async deleteOrder(order: Order) {
    if (!order.id || !window.confirm('Delete order ' + (order.ebayOrderNumber || order.id) + ' and its pending packing items?')) return;
    this.error = '';
    try { await this.orders.deleteOrder('orders', order.id); }
    catch (error) { this.error = error instanceof Error ? error.message : 'Unable to delete this order.'; }
  }
}
