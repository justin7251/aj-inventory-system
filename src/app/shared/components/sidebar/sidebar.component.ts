import { Component, EventEmitter, Input, Output } from '@angular/core';
import { connectors, routeInfo, sections } from '../../navigation';

@Component({
  selector:'app-sidebar',standalone:false,
  templateUrl:'./sidebar.component.html',styleUrls:['./sidebar.component.scss']
})
export class SidebarComponent {
  readonly sections = sections;
  readonly connectors = connectors;
  @Input() collapsed = false;
  @Input() mobile = false;
  @Input() route = routeInfo('/');
  @Output() toggle = new EventEmitter<void>();
  @Output() navigate = new EventEmitter<void>();
  showConnectors = false;
}
