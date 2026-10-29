import { of, throwError } from 'rxjs';
import { EbayService } from '../../services/ebay.service';
import { EbayConnectorComponent } from './ebay-connector.component';

describe('EbayConnectorComponent', () => {
  let connector: jasmine.SpyObj<EbayService>;
  let component: EbayConnectorComponent;

  beforeEach(() => {
    connector = jasmine.createSpyObj('EbayService', ['fetchNewEbayOrders']);
    component = new EbayConnectorComponent(connector);
  });

  it('shows sample orders after the preview is loaded', async () => {
    const orders = [{
      id: 'sample', user_id: 'demo', customer_name: 'Example customer', telephone: 5551234,
      delivery_address: '', payment_type: 'Cash', items: [], delivery_cost: 0, discount: 0, total_cost: 0,
    }];
    connector.fetchNewEbayOrders.and.returnValue(of(orders));
    await component.loadPreview();
    expect(component.orders).toEqual(jasmine.arrayContaining([jasmine.objectContaining(orders[0])]));
    expect(component.loaded).toBeTrue();
    expect(component.isLoading).toBeFalse();
  });

  it('reports a failed preview and clears the loading state', async () => {
    connector.fetchNewEbayOrders.and.returnValue(throwError(() => new Error('Preview failed')));
    await component.loadPreview();
    expect(component.orders).toEqual([]);
    expect(component.errorMessage).toBe('Preview failed');
    expect(component.isLoading).toBeFalse();
  });
});
