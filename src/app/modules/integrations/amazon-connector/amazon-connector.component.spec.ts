import { of, throwError } from 'rxjs';
import { AmazonService } from '../../services/amazon.service';
import { AmazonConnectorComponent } from './amazon-connector.component';

describe('AmazonConnectorComponent', () => {
  let connector: jasmine.SpyObj<AmazonService>;
  let component: AmazonConnectorComponent;

  beforeEach(() => {
    connector = jasmine.createSpyObj('AmazonService', ['fetchNewAmazonOrders']);
    component = new AmazonConnectorComponent(connector);
  });

  it('shows sample orders after the preview is loaded', async () => {
    const orders = [{
      id: 'sample', user_id: 'demo', customer_name: 'Example customer', telephone: 5551234,
      delivery_address: '', payment_type: 'Cash', items: [], delivery_cost: 0, discount: 0, total_cost: 0,
    }];
    connector.fetchNewAmazonOrders.and.returnValue(of(orders));
    await component.loadPreview();
    expect(component.orders).toEqual(jasmine.arrayContaining([jasmine.objectContaining(orders[0])]));
    expect(component.loaded).toBeTrue();
    expect(component.isLoading).toBeFalse();
  });

  it('reports a failed preview and clears the loading state', async () => {
    connector.fetchNewAmazonOrders.and.returnValue(throwError(() => new Error('Preview failed')));
    await component.loadPreview();
    expect(component.orders).toEqual([]);
    expect(component.errorMessage).toBe('Preview failed');
    expect(component.isLoading).toBeFalse();
  });
});
