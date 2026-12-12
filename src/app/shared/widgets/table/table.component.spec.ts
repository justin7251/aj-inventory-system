import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatInputModule } from '@angular/material/input';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { TableComponent } from './table.component';

describe('TableComponent', () => {
  let component: TableComponent;
  let fixture: ComponentFixture<TableComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [MatTableModule, MatSortModule, MatPaginatorModule, MatInputModule, NoopAnimationsModule],
      declarations: [ TableComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(TableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('refreshes rows when stock changes after the view loads', () => {
    fixture.componentRef.setInput('columnHeader', { quantity: 'Quantity' });
    fixture.componentRef.setInput('tableData', [{ quantity: 9 }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('td').textContent.trim()).toBe('9');
    fixture.componentRef.setInput('tableData', [{ quantity: 4 }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('td').textContent.trim()).toBe('4');
  });

  it('selects only matching rows and drops stale selections on refresh', () => {
    const rows = [
      { id: 'a', name: 'Tray', status: 'Pending', keywords: 'SKU-123' },
      { id: 'b', name: 'Desk', status: 'Pending' },
      { id: 'c', name: 'Tray', status: 'Shipped', keywords: 'SKU-123' }
    ];
    fixture.componentRef.setInput('columnHeader', { name: 'Product', status: 'Status' });
    fixture.componentRef.setInput('tableData', rows);
    fixture.detectChanges();
    component.applyFilter(' sku-123 ', 'Pending');
    component.toggleAll();
    expect([...component.selected]).toEqual(['a']);
    component.tableData = rows.slice(1);
    expect(component.selected.size).toBe(0);
    component.applyFilter('', 'Pending');
    component.toggleAll();
    expect([...component.selected]).toEqual(['b']);
    component.applyFilter('', '');
    expect(component.selected.size).toBe(0);
  });

  it('searches hidden details and reveals them without resetting the search', () => {
    fixture.componentRef.setInput('columnHeader', { name: 'Customer', phone: 'Phone' });
    fixture.componentRef.setInput('detailColumns', ['phone']);
    fixture.componentRef.setInput('tableData', [{ name: 'Buyer', phone: '123' }, { name: 'Other', phone: '456' }]);
    fixture.detectChanges();
    component.applyFilter('123', '');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody').textContent).not.toContain('123');
    fixture.nativeElement.querySelector('.toolbar button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('123');
    expect(component.dataSource.filteredData.length).toBe(1);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
