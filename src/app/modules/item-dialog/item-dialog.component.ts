import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { OrderItem } from '../model/order.model';

@Component({
  selector: 'app-item-dialog',
  standalone: false,
  templateUrl: './item-dialog.component.html',
  styleUrls: ['./item-dialog.component.scss'],
})
export class ItemDialogComponent {
  constructor(@Inject(MAT_DIALOG_DATA) readonly items: OrderItem[]) {}
}
