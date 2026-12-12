import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProductService } from '../services/product.service'; // Changed ItemService to ProductService
import { Product } from '../model/product.model';
import { MatDialog } from '@angular/material/dialog';
import { BarcodeScannerComponent } from '../../shared/components/barcode-scanner/barcode-scanner.component';

@Component({
  selector: 'app-items',
  standalone: false,
  templateUrl: './items.component.html',
  styleUrls: ['./items.component.scss']
})
export class ItemsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  barcodeFilter = '';
  rows: (Product & {status: string})[] = [];
  loading = true;
  loadError = false;
  tableData: Product[] = [];
  filteredTableData: Product[] = [];
  constructor(private productService: ProductService, public dialog: MatDialog) { } // Changed itemService to productService

  ngOnInit() {
    this.productService.getAllProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => {
        this.tableData = products.filter(product => !product.deleted);
        this.loading = false;
        this.filterProductsByBarcode(this.barcodeFilter);
      },
      error: () => { this.loading = false; this.loadError = true; },
    });
  }

  openBarcodeScanner(): void {
    const dialogRef = this.dialog.open(BarcodeScannerComponent, {
      width: '500px'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.filterProductsByBarcode(result);
      }
    });
  }

  filterProductsByBarcode(barcode: string): void {
    this.barcodeFilter = barcode;
    this.filteredTableData = this.tableData.filter(product => !barcode || product.barcode === barcode);
    this.rows = this.filteredTableData.map(product => ({
      ...product, status: product.quantity <= 0 ? 'Out of stock' : product.quantity <= 10 ? 'Low stock' : 'In stock'
    }));
  }
  
  clearFilter(): void {
    this.filterProductsByBarcode('');
  }

  get visibleStock(): number {
    return this.filteredTableData.reduce((sum, item) => sum + (+item.quantity || 0), 0);
  }

  deleteProduct(id: string) {
    return this.productService.deleteProduct(id);
  }

  columnHeader = {
    'product_no': 'SKU',
    'product_name': 'Product',
    'quantity': 'On hand',
    'status': 'Stock status',
    'color': 'Color',
    'price': 'Price',
    'barcode': 'Barcode'
  };
}
