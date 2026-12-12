import { Component, OnInit } from '@angular/core';
import { Observable, map, catchError, of } from 'rxjs';
import { Product } from '../../../model/product.model';
import { ProductService } from '../../../services/product.service';

@Component({
  selector: 'app-low-stock-products',
  standalone: false,
  templateUrl: './low-stock-products.component.html',
  styleUrls: ['./low-stock-products.component.scss']
})
export class LowStockProductsComponent implements OnInit {
  lowStockProducts$: Observable<Product[]>;
  error = false;
  threshold = 10; // Default threshold

  constructor(private productService: ProductService) { }

  ngOnInit(): void {
    this.lowStockProducts$ = this.productService.getLowStockProducts(this.threshold).pipe(
      map(products => products.filter(product => !product.deleted).sort((a,b) => a.quantity - b.quantity)),
      catchError(() => { this.error = true; return of([]); })
    );
  }
}
