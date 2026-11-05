import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatInputModule } from '@angular/material/input';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TableComponent } from '../../shared/widgets/table/table.component';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ItemsComponent } from './items.component';
import { ProductService } from '../services/product.service'; // Changed ItemService to ProductService
import { MatDialogModule } from '@angular/material/dialog'; // Import MatDialogModule


describe('ItemsComponent', () => {
  let component: ItemsComponent;
  let fixture: ComponentFixture<ItemsComponent>;
  let mockProductService: any; // Changed mockItemService to mockProductService

  beforeEach(waitForAsync(() => {
    // Create a spy object for ProductService
    mockProductService = jasmine.createSpyObj('ProductService', ['getAllProducts', 'deleteProduct']); // Assuming deleteProduct is the method

    TestBed.configureTestingModule({
      declarations: [ItemsComponent, TableComponent],
      imports: [MatCardModule, MatTableModule, MatSortModule, MatPaginatorModule, MatInputModule, NoopAnimationsModule, MatDialogModule], // Add MatDialogModule here
      providers: [
        { provide: ProductService, useValue: mockProductService } // Use ProductService
      ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ItemsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should fetch products on init and populate tableData and filteredTableData', () => {
      const products = [
        { id: '1', product_no: 'P001', product_name: 'Product 1', color: 'Red', price: 100, quantity: 10, barcode: 'BC001' },
        { id: '2', product_no: 'P002', product_name: 'Product 2', color: 'Blue', price: 200, quantity: 5, barcode: 'BC002' },
      ];
      mockProductService.getAllProducts.and.returnValue(of(products));

      component.ngOnInit();

      expect(mockProductService.getAllProducts).toHaveBeenCalled();
      expect(component.tableData.length).toBe(2);
      expect(component.filteredTableData.length).toBe(2);

      expect(component.tableData[0]).toEqual(jasmine.objectContaining({
        id: '1', // Changed from $key
        product_no: 'P001',
        product_name: 'Product 1',
        barcode: 'BC001'
      }));
      expect(component.filteredTableData[0]).toEqual(jasmine.objectContaining({
        id: '1',
        product_no: 'P001',
      }));
    });
  });

  describe('deleteProduct', () => {
    it('should call ProductService.deleteProduct with correct parameters', async () => {
      const sampleProductId = 'test-prod-id';
      mockProductService.deleteProduct.and.returnValue(Promise.resolve()); // Assuming deleteProduct


      await component.deleteProduct(sampleProductId);

      expect(mockProductService.deleteProduct).toHaveBeenCalledWith(sampleProductId);
    });
  });

  // Add tests for openBarcodeScanner, filterProductsByBarcode, clearFilter
  describe('Barcode Scanning', () => {
    it('should open barcode scanner dialog', () => {
      spyOn(component.dialog, 'open').and.returnValue(jasmine.createSpyObj('dialog', { afterClosed: of('123') }));
      component.openBarcodeScanner();
      expect(component.dialog.open).toHaveBeenCalled();
    });

    it('should filter products by barcode when scanner returns a result', () => {
      component.tableData = [
        { id: '1', product_no: 'P001', product_name: 'Product A', barcode: '123', quantity: 1, color: 'red', price: 10, product_type: 'typeA' },
        { id: '2', product_no: 'P002', product_name: 'Product B', barcode: '456', quantity: 1, color: 'blue', price: 20, product_type: 'typeB' }
      ];
      component.filterProductsByBarcode('123');
      expect(component.filteredTableData.length).toBe(1);
      expect(component.filteredTableData[0].barcode).toBe('123');
    });

    it('should clear barcode filter', () => {
      component.tableData = [
        { id: '1', product_no: 'P001', product_name: 'Product A', barcode: '123', quantity: 1, color: 'red', price: 10, product_type: 'typeA' },
        { id: '2', product_no: 'P002', product_name: 'Product B', barcode: '456', quantity: 1, color: 'blue', price: 20, product_type: 'typeB' }
      ];
      component.filteredTableData = [component.tableData[0]]; // Simulate a filter being active
      component.clearFilter();
      expect(component.filteredTableData.length).toBe(2);
    });
  });

});
