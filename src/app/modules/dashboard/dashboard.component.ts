import { Component, inject } from '@angular/core';
import { DashboardService } from '../dashboard.service';
import { map } from 'rxjs';

@Component({
  selector: 'app-dashboard', standalone: false,
  templateUrl: './dashboard.component.html', styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent {
  private readonly dashboard = inject(DashboardService);
  readonly summary$ = this.dashboard.getOrderSummaryData();
  readonly sales$ = this.dashboard.getMonthlySalesAndOrdersData();
  readonly costs$ = this.dashboard.getMonthlyCogsAndRevenue();
  readonly recent$ = this.dashboard.getRecentOrders();
  readonly channels$ = this.dashboard.getChannelBreakdownData().pipe(map(result => ({
    ...result, revenue: result.items.reduce((total, item) => total + item.revenue, 0)
  })));
  products$ = this.dashboard.getSalesByProductData();
  showCosts = false;
  rangeError = '';

  filterProducts(start: string, end: string) {
    if (!start || !end || start > end) {
      this.rangeError = 'Choose a start and end date in chronological order.';
      return;
    }
    this.rangeError = '';
    this.products$ = this.dashboard.getSalesByProductData(new Date(start + 'T00:00:00'), new Date(end + 'T00:00:00'));
  }

  resetProducts() {
    this.rangeError = '';
    this.products$ = this.dashboard.getSalesByProductData();
  }
}
