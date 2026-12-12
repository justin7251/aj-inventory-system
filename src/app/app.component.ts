import { Appearance } from './shared/appearance';
import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  constructor(readonly appearance: Appearance) {}
  title = 'AJ Inventory System';
}
