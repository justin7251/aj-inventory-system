import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FedExService } from './fedex.service';
import { environment } from '../../../environments/environment';

// Define simplified interfaces for testing as used in the service
interface FedExRateRequest {
  shipperAddress: any;
  recipientAddress: any;
  packages: Array<{ weight: { value: number, units: 'LB' | 'KG' } }>;
}

interface FedExLabelRequest {
  shipper: any; recipient: any; serviceType: string; packagingType: string;
  packages: Array<{ weight: { value: number, units: 'LB' | 'KG' } }>;
  labelSpecification: { imageType: 'PNG' | 'PDF' | 'ZPLII', labelStockType: string };
}

interface FedExTrackingRequest {
  trackingNumber: string;
}


describe('FedExService', () => {
  const original = environment.fedexApiConfig;
  const service = () => TestBed.inject(FedExService);
  let httpMock: HttpTestingController;

  const mockRateRequest: FedExRateRequest = {
    shipperAddress: { postalCode: '90210', countryCode: 'US' },
    recipientAddress: { postalCode: '10001', countryCode: 'US' },
    packages: [{ weight: { value: 5, units: 'LB' } }]
  };

  const mockLabelRequest: FedExLabelRequest = {
    shipper: { name: 'Test Shipper' }, recipient: { name: 'Test Recipient' },
    serviceType: 'FEDEX_GROUND', packagingType: 'YOUR_PACKAGING',
    packages: [{ weight: { value: 5, units: 'LB' } }],
    labelSpecification: { imageType: 'PNG', labelStockType: 'PAPER_4X6' }
  };

  const mockTrackingRequest: FedExTrackingRequest = { trackingNumber: '123456789012' };


  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [FedExService]
    });
    httpMock = TestBed.inject(HttpTestingController);

    environment.fedexApiConfig = { // Ensure this is defined for tests
      endpoint: 'https://mock-fedex-api.com',
      // mockRateDataUrl: undefined // if you had specific mock files
      apiKey: 'test',
      apiMocking: true,
      mockDataUrl: ''
    };
  });

  afterEach(() => {
    environment.fedexApiConfig = original;
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service()).toBeTruthy();
  });

  describe('getShippingRates', () => {
    it('posts the request to the configured rates endpoint', () => {
      const response = [{ serviceName: 'Express' }];
      service().getShippingRates(mockRateRequest).subscribe(result => expect<unknown>(result).toEqual(response));
      const req = httpMock.expectOne({ method: 'POST', url: 'https://mock-fedex-api.com/rates' });
      expect(req.request.body).toEqual(mockRateRequest);
      req.flush(response);
    });

    it('should return hardcoded mock rates if API endpoint is NOT set (mock)', (done) => {
        environment.fedexApiConfig.endpoint = undefined;
        spyOn(console, 'log');
        const hardcodedRates = (service() as any).getHardcodedMockRates(mockRateRequest);
        service().getShippingRates(mockRateRequest).subscribe(rates => {
          expect(rates.length).toBe(hardcodedRates.length);
          expect(console.log).toHaveBeenCalledWith('FedExService: Simulating getShippingRates (mock). Request:', mockRateRequest);
           if (hardcodedRates.length > 0) {
            expect(rates[0].serviceName).toEqual(hardcodedRates[0].serviceName);
        }
          done();
        });
        // No HTTP call expected
      });
  });

  describe('createShippingLabel', () => {
    it('posts the request to the configured shipments endpoint', () => {
      const response = { trackingNumber: 'FX123' };
      service().createShippingLabel(mockLabelRequest).subscribe(result => expect<unknown>(result).toEqual(response));
      const req = httpMock.expectOne({ method: 'POST', url: 'https://mock-fedex-api.com/shipments' });
      expect(req.request.body).toEqual(mockLabelRequest);
      req.flush(response);
    });
    it('should return a hardcoded mock label if API endpoint is NOT set (mock)', (done) => {
        environment.fedexApiConfig.endpoint = undefined;
        spyOn(console, 'log');
        service().createShippingLabel(mockLabelRequest).subscribe(labelResponse => {
          expect(labelResponse?.trackingNumber).toMatch(/^FX[0-9]+$/);
          expect(console.log).toHaveBeenCalledWith('FedExService: Simulating createShippingLabel (mock). Request:', mockLabelRequest);
          done();
        });
      });
  });

  describe('trackShipment', () => {
    it('posts the request to the configured track endpoint', () => {
      const response = mockTrackingRequest;
      service().trackShipment(mockTrackingRequest).subscribe(result => expect<unknown>(result).toEqual(response));
      const req = httpMock.expectOne({ method: 'POST', url: 'https://mock-fedex-api.com/track' });
      expect(req.request.body).toEqual(mockTrackingRequest);
      req.flush(response);
    });

     it('should return hardcoded mock tracking info if API endpoint is NOT set (mock)', (done) => {
        environment.fedexApiConfig.endpoint = undefined;
        spyOn(console, 'log');
        const hardcodedTracking = (service() as any).getHardcodedMockTrackingInfo(mockTrackingRequest.trackingNumber);
        service().trackShipment(mockTrackingRequest).subscribe(trackingResponse => {
          expect(trackingResponse?.trackingNumber).toEqual(hardcodedTracking.trackingNumber);
          expect(console.log).toHaveBeenCalledWith('FedExService: Simulating trackShipment (mock). Request:', mockTrackingRequest);
          done();
        });
      });
  });
});
