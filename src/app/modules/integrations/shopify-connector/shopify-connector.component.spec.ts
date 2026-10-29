import { of, throwError } from 'rxjs';
import { ShopifyService } from '../../services/shopify.service';
import { ShopifyConnectorComponent } from './shopify-connector.component';

describe('ShopifyConnectorComponent', () => {
  let connector: jasmine.SpyObj<ShopifyService>;
  let component: ShopifyConnectorComponent;

  beforeEach(() => {
    connector = jasmine.createSpyObj('ShopifyService', ['fetchNewShopifyOrders']);
    component = new ShopifyConnectorComponent(connector);
  });

  it('shows sample orders after the preview is loaded', async () => {
    const orders = [{
      id: 'sample', user_id: 'demo', customer_name: 'Example customer', telephone: 5551234,
      delivery_address: '', payment_type: 'Cash', items: [], delivery_cost: 0, discount: 0, total_cost: 0,
    }];
    connector.fetchNewShopifyOrders.and.returnValue(of(orders));
    await component.loadPreview();
    expect(component.orders).toEqual(jasmine.arrayContaining([jasmine.objectContaining(orders[0])]));
    expect(component.loaded).toBeTrue();
    expect(component.isLoading).toBeFalse();
  });

  it('reports a failed preview and clears the loading state', async () => {
    connector.fetchNewShopifyOrders.and.returnValue(throwError(() => new Error('Preview failed')));
    await component.loadPreview();
    expect(component.orders).toEqual([]);
    expect(component.errorMessage).toBe('Preview failed');
    expect(component.isLoading).toBeFalse();
  });
});
