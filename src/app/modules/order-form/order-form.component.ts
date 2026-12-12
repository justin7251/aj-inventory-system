import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { orderTotals } from '../services/order-totals';
import { OrderItem } from '../model/order.model';
import { Product } from '../model/product.model';
import { OrderService } from '../services/order.service';
import { ProductService } from '../services/product.service';

@Component({
  selector: 'app-order-form',
  standalone: false,
  templateUrl: './order-form.component.html',
  styleUrls: ['./order-form.component.scss'],
})
export class OrderFormComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  orderId: string | null = null;
  availableProducts: Product[] = [];
  loading = false;
  saving = false;
  errorMessage = '';
  private readonly fb = inject(NonNullableFormBuilder);
  readonly orderForm = this.fb.group({
    ebayOrderNumber: ['', Validators.maxLength(100)],
    customer_name: ['', Validators.required],
    telephone: this.fb.control<string | number>('', Validators.required),
    delivery_address: [''],
    payment_type: ['', Validators.required],
    delivery_cost: [0, [Validators.required, Validators.min(0)]],
    discount: [0, [Validators.required, Validators.min(0)]],
    items: this.fb.array<ReturnType<OrderFormComponent['itemGroup']>>([], Validators.required),
  });

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private orders: OrderService,
    private products: ProductService,
    private snackBar: MatSnackBar
  ) {}

  get isEditMode(): boolean {
    return !!this.orderId;
  }

  async ngOnInit(): Promise<void> {
    this.orderId = this.route.snapshot.paramMap.get('id');
    this.products.getAllProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => this.availableProducts = products.filter(product => !product.deleted),
      error: () => this.errorMessage = 'The product catalog could not be loaded.',
    });

    if (!this.orderId) {
      this.addItem();
      return;
    }

    this.loading = true;
    try {
      const order = await firstValueFrom(this.orders.getOrderById(this.orderId).pipe(takeUntilDestroyed(this.destroyRef)));
      if (!order) {
        throw new Error('Order was not found.');
      }
      this.orderForm.patchValue(order);
      (order.items ?? []).forEach(item => this.addItem(item));
    } catch {
      this.errorMessage = 'Could not load this order.';
    } finally {
      this.loading = false;
    }
  }

  get itemForms() {
    return this.orderForm.controls.items;
  }

  addItem(item?: OrderItem): void {
    this.itemForms.push(this.itemGroup(item));
  }

  private itemGroup(item?: OrderItem) {
    return this.fb.group({
      product_no: [item?.product_no ?? '', Validators.required],
      product_name: [item?.product_name ?? ''],
      quantity: [item?.quantity ?? 1, [Validators.required, Validators.min(1)]],
      item_cost: [item?.item_cost ?? 0, [Validators.required, Validators.min(0)]],
    });
  }

  selectProduct(index: number, sku: string): void {
    const product = this.availableProducts.find(candidate => candidate.product_no === sku);
    if (product) {
      this.itemForms.at(index).patchValue({ product_name: product.product_name, item_cost: Number(product.price) });
    }
  }

  deleteItem(index: number): void {
    const line = this.itemForms.at(index);
    if (line.controls.product_no.value && !window.confirm('Remove this item from the order?')) return;
    this.itemForms.removeAt(index);
  }

  get total(): number {
    const parts = this.orderForm.getRawValue();
    return orderTotals(parts.items, parts.delivery_cost, parts.discount).total_cost;
  }

  async onSubmit(): Promise<void> {
    if (this.loading || this.saving) {
      return;
    }
    if (this.orderForm.invalid || this.total < 0) {
      this.orderForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const data = { ...this.orderForm.getRawValue(), total_cost: this.total };
    try {
      if (this.orderId) {
        const { ebayOrderNumber, ...changes } = data;
        await this.orders.updateOrder(this.orderId, changes);
      } else {
        await this.orders.createOrder(data);
      }
      this.snackBar.open(this.orderId ? 'Order updated.' : 'Order created.', 'Close', { duration: 3000 });
      await this.router.navigate(['/order']);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Could not save the order.';
    } finally {
      this.saving = false;
    }
  }
}
