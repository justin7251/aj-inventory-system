import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { EbayService } from './ebay.service';
import { Order } from '../model/order.model';
import { environment } from '../../../environments/environment';

// Define a type for the raw order structure from the mock eBay API for test data
interface RawEbayOrderTest {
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
  orderDate: string;
}

describe('EbayService', () => {
  const service = () => TestBed.inject(EbayService);
  let httpMock: HttpTestingController;
  let originalEbayApiConfig: any;

  const mockRawEbayOrders: RawEbayOrderTest[] = [
    {
      ebayOrderId: 'EBAY-TEST-001',
      buyerUsername: 'test_buyer_1',
      buyerShippingAddress: '1 Test Address, Testville',
      paymentMethod: 'TestPay',
      shippingCost: 5.00,
      orderDiscount: 1.00,
      orderTotal: 24.00,
      items: [
        { sku: 'TSKU001', productTitle: 'Test Product A', quantitySold: 1, unitPrice: 20.00, lineItemTotal: 20.00 },
      ],
      orderDate: new Date().toISOString()
    },
    {
      ebayOrderId: 'EBAY-TEST-002',
      buyerUsername: 'test_buyer_2',
      buyerShippingAddress: '2 Another St, Anothertown',
      paymentMethod: 'CreditCardTest',
      shippingCost: 2.50,
      orderDiscount: 0.00,
      orderTotal: 42.50,
      items: [
        { sku: 'TSKU002', productTitle: 'Test Product B', quantitySold: 2, unitPrice: 20.00, lineItemTotal: 40.00 },
      ],
      orderDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // Yesterday
    }
  ];

  beforeEach(() => {
    // Store original environment config and restore it later if necessary,
    // though TestBed usually isolates this.
    originalEbayApiConfig = { ...environment.ebayApiConfig };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [EbayService]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // Verify that no unmatched requests are outstanding.
    environment.ebayApiConfig = originalEbayApiConfig; // Restore original config
  });

  it('should be created', () => {
    expect(service()).toBeTruthy();
  });

  describe('fetchNewEbayOrders', () => {
    it('should fetch from mockDataUrl if configured and transform orders', (done) => {
      environment.ebayApiConfig = { mockDataUrl: '/assets/mock-ebay-orders.json', endpoint: '', apiKey: '' };

      service().fetchNewEbayOrders().subscribe((orders: Order[]) => {
        expect(orders.length).toBe(2);
        expect(orders[0].id).toBe('EBAY-TEST-001');
        expect(orders[0].customer_name).toBe('test_buyer_1');
        expect(orders[0].items[0].product_no).toBe('TSKU001');
        expect(orders[0].total_cost).toBe(24.00);

        expect(orders[1].id).toBe('EBAY-TEST-002');
        expect(orders[1].items[0].quantity).toBe(2);
        done();
      });

      const req = httpMock.expectOne('/assets/mock-ebay-orders.json');
      expect(req.request.method).toBe('GET');
      req.flush(mockRawEbayOrders); // Respond with mock data
    });

    it('returns no orders without a configured source', () => {
      environment.ebayApiConfig = { ...environment.ebayApiConfig, endpoint: '', mockDataUrl: '' };
      service().fetchNewEbayOrders().subscribe(orders => expect(orders).toEqual([]));
    });

    it('should handle HTTP errors when fetching from mockDataUrl by returning an empty array', (done) => {
      environment.ebayApiConfig = { mockDataUrl: '/assets/mock-ebay-orders.json', endpoint: '', apiKey: '' };
      const errorMessage = 'Mock HTTP Error';

      service().fetchNewEbayOrders().subscribe((orders: Order[]) => {
        expect(orders.length).toBe(0); // Should return empty array on error
        done();
      });

      const req = httpMock.expectOne('/assets/mock-ebay-orders.json');
      req.flush(errorMessage, { status: 500, statusText: 'Server Error' });
    });

    it('uses the configured orders endpoint and retains the unit price', () => {
      environment.ebayApiConfig = { mockDataUrl: '', endpoint: '/ebay', apiKey: '' };
      service().fetchNewEbayOrders().subscribe(orders => {
        expect(orders[1].items[0].item_cost).toBe(mockRawEbayOrders[1].items[0].unitPrice);
      });
      httpMock.expectOne({ method: 'GET', url: '/ebay/new-orders' }).flush(mockRawEbayOrders);
    });
  });

  describe('transformRawOrderToAppOrder', () => {
    it('should correctly transform a raw eBay order to the application Order model', () => {
      const rawOrder: RawEbayOrderTest = mockRawEbayOrders[0];
      // Access private method for testing (common pattern, but be mindful of encapsulation)
      const transformedOrder = (service() as any).transformRawOrderToAppOrder(rawOrder);

      expect(transformedOrder.id).toBe(rawOrder.ebayOrderId);
      expect(transformedOrder.customer_name).toBe(rawOrder.buyerUsername);
      expect(transformedOrder.delivery_address).toBe(rawOrder.buyerShippingAddress);
      expect(transformedOrder.payment_type).toBe(rawOrder.paymentMethod);
      expect(transformedOrder.delivery_cost).toBe(rawOrder.shippingCost);
      expect(transformedOrder.discount).toBe(rawOrder.orderDiscount);
      expect(transformedOrder.total_cost).toBe(rawOrder.orderTotal);
      expect(transformedOrder.created_date).toBe(new Date(rawOrder.orderDate).toISOString());
      expect(transformedOrder.user_id).toBe('ebay_integration');

      expect(transformedOrder.items.length).toBe(1);
      const firstItem = transformedOrder.items[0];
      const rawFirstItem = rawOrder.items[0];
      expect(firstItem.product_no).toBe(rawFirstItem.sku);
      expect(firstItem.product_name).toBe(rawFirstItem.productTitle);
      expect(firstItem.quantity).toBe(rawFirstItem.quantitySold);
      expect(firstItem.item_cost).toBe(rawFirstItem.unitPrice);
    });
  });
});
