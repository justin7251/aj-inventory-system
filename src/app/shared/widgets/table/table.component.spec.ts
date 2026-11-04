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

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
