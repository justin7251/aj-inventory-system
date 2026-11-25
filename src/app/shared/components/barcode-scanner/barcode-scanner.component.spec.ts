import { MatDialogRef } from '@angular/material/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BarcodeScannerComponent } from './barcode-scanner.component';

describe('BarcodeScannerComponent', () => {
  let component: BarcodeScannerComponent;
  let fixture: ComponentFixture<BarcodeScannerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [{ provide: MatDialogRef, useValue: { close: jasmine.createSpy('close') } }],
      imports: [BarcodeScannerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BarcodeScannerComponent);
    component = fixture.componentInstance;

  });

  it('returns a scanned SKU without opening the camera', () => {
    component.onScanSuccess('ABC123');
    expect(component.dialogRef.close).toHaveBeenCalledWith('ABC123');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
