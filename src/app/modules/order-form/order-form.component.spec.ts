import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { OrderFormComponent } from './order-form.component';
import { OrderService } from '../services/order.service';
import { ProductService } from '../services/product.service';

describe('OrderFormComponent', () => {
  let fixture: ComponentFixture<OrderFormComponent>;
  let orders: jasmine.SpyObj<OrderService>;
  let route: { snapshot: { paramMap: ReturnType<typeof convertToParamMap> } };
  let navigate: jasmine.Spy;
  const item = { product_no: 'P001', product_name: 'Product A', quantity: 2, item_cost: 10 };
  const fields = {
    user_id: 'legacy-id', customer_name: 'Customer', payment_type: 'Cash',
    delivery_address: 'Example Street', telephone: 5551234, delivery_cost: 5,
    discount: 0, items: [item], total_cost: 25,
  };

  beforeEach(async () => {
    orders = jasmine.createSpyObj('OrderService', ['createOrder', 'getOrderById', 'updateOrder']);
    route = { snapshot: { paramMap: convertToParamMap({}) } };
    await TestBed.configureTestingModule({
      declarations: [OrderFormComponent],
      imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: OrderService, useValue: orders },
        { provide: ProductService, useValue: { getAllProducts: () => of([]) } },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
      ],
    }).compileComponents();
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(OrderFormComponent);
  });

  it('saves a new order with the computed total', async () => {
    fixture.detectChanges();
    const form = fixture.componentInstance;
    form.orderForm.patchValue({ ...fields, ebayOrderNumber: '12-34567-89012' });
    await form.onSubmit();
    expect(orders.createOrder).toHaveBeenCalledWith(jasmine.objectContaining({ items: [item], total_cost: 25, ebayOrderNumber: '12-34567-89012' }));
    expect(navigate).toHaveBeenCalledWith(['/order']);
  });

  it('loads and updates an existing order through the same form', async () => {
    route.snapshot.paramMap = convertToParamMap({ id: 'order-123' });
    orders.getOrderById.and.returnValue(of({ ...fields, status: 'Processing', ebayOrderNumber: '12-34567-89012' }));
    fixture.detectChanges();
    await fixture.whenStable();
    const form = fixture.componentInstance;
    form.itemForms.at(0).patchValue({ quantity: 3 });
    await form.onSubmit();
    expect(orders.updateOrder).toHaveBeenCalledWith('order-123', jasmine.objectContaining({ total_cost: 35 }));
    const changes = orders.updateOrder.calls.mostRecent().args[1];
    expect('status' in changes).toBeFalse();
    expect('ebayOrderNumber' in changes).toBeFalse();
    expect(orders.createOrder).not.toHaveBeenCalled();
  });
});
