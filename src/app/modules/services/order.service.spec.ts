import { orderTotals } from './order-totals';
import { firstValueFrom, of } from 'rxjs';
import { InventoryDataService } from './inventory-data.service';
import { OrderService } from './order.service';

describe('OrderService', () => {
  it('reads through the account-scoped inventory data service', async () => {
    const data = jasmine.createSpyObj<InventoryDataService>('InventoryDataService', ['list']);
    const service = new OrderService(undefined, data, undefined);
    data.list.and.returnValue(of([{ id: 'new', created_date: '2026-01-02' }, { id: 'old', created_date: '2026-01-01' }]));
    expect((await firstValueFrom(service.getAllOrders())).map(order => order.id)).toEqual(['old', 'new']);
    expect(data.list).toHaveBeenCalledWith('orders');
  });
});

describe('orderTotals', () => {
  it('subtracts a discount once and excludes customer delivery from merchandise earnings', () => {
    const items = [
      { product_no: 'A', quantity: 3, item_cost: 0.1, unitCostAtSale: 0.05 },
      { product_no: 'B', quantity: 1, item_cost: 4.99, unitCostAtSale: 2 },
    ];
    expect(orderTotals(items, 1.99, 0.29)).toEqual({ total_cost: 6.99, totalEarnings: 2.85 });
  });
});
