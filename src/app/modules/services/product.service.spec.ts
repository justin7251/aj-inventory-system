import { firstValueFrom, of } from 'rxjs';
import { InventoryDataService } from './inventory-data.service';
import { ProductService } from './product.service';

describe('ProductService', () => {
  it('reads through the account-scoped inventory data service', async () => {
    const data = jasmine.createSpyObj<InventoryDataService>('InventoryDataService', ['list']);
    const service = new ProductService(undefined, data);
    const products = [{ id: 'one', product_no: 'SKU1', quantity: 5 }];
    data.list.and.returnValue(of(products));
    expect(await firstValueFrom(service.getAllProducts())).toEqual(jasmine.arrayContaining([jasmine.objectContaining(products[0])]));
    expect(data.list).toHaveBeenCalledWith('products');
  });
});
