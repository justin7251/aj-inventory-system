import { SharedModule } from '../../shared/shared.module';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { OrderService } from '../services/order.service';
import { OrderComponent } from './order.component';

describe('OrderComponent', () => {
  let component: OrderComponent;
  let fixture: ComponentFixture<OrderComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SharedModule,MatCardModule, MatTableModule, MatPaginatorModule, RouterTestingModule, NoopAnimationsModule],
      declarations: [ OrderComponent ],
      providers: [
        { provide: OrderService, useValue: { getAllOrders: () => of([{ id: 'order-id', customer_name: 'Buyer', ebayOrderNumber: '12-34567-89012', status: 'Pending' }]) } },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(OrderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows the eBay reference alongside the customer', () => {
    expect(fixture.nativeElement.querySelector('td').textContent).toContain('eBay 12-34567-89012');
    expect(component.pendingCount).toBe(1);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
