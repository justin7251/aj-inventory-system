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
