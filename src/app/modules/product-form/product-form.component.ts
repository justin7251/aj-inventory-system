import { Component, OnInit } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, Validators } from "@angular/forms";
import { ProductService } from '../services/product.service'; // Changed ItemService to ProductService
import { MatDialog } from '@angular/material/dialog';
import { BarcodeScannerComponent } from '../../shared/components/barcode-scanner/barcode-scanner.component';

@Component({
  
  standalone: false,
  templateUrl: './product-form.component.html',
  styleUrls: ['./product-form.component.scss']
})
export class ProductFormComponent implements OnInit {
  productForm: UntypedFormGroup;
  ProductType: any = ['Paperback', 'Case binding', 'Perfect binding', 'Saddle stitch binding', 'Spiral binding'];
  errorMessage: string = '';
  successMessage = '';
  saving = false;

  constructor(
    public fb: UntypedFormBuilder,
    public productService: ProductService, // Changed db to productService
    public dialog: MatDialog
  ) { }

  ngOnInit() {
    this.submitProductForm();
  }

  submitProductForm() {
    this.productForm = this.fb.group({
      product_no: ['', [Validators.required]],
      product_name: ['', [Validators.required]],
      color: ['', [Validators.required]],
      quantity: [0, [Validators.required, Validators.min(0)]],
      price: ['', [Validators.required, Validators.min(0)]],
      costPrice: ['', [Validators.required, Validators.min(0)]],
      barcode: [''] // Added barcode form control
    });
  }

  openBarcodeScanner(): void {
    const dialogRef = this.dialog.open(BarcodeScannerComponent, {
      width: '500px'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.productForm.patchValue({ barcode: result });
      }
    });
  }

  public handleError = (controlName: string, errorName: string) => {
    return this.productForm.controls[controlName].hasError(errorName);
  }
  
  resetForm(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.productForm.reset({ quantity: 0, barcode: '' });
  }

  async addProduct(): Promise<void> {
    if (this.productForm.invalid || this.saving) {
      this.productForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    try {
      await this.productService.addProduct(this.productForm.value);
      this.resetForm();
      this.successMessage = 'Product created.';
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Unable to create the product.';
    } finally {
      this.saving = false;
    }
  }
}

