import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, inject } from '@angular/core';
import { Appearance } from '../../appearance';
import { destinations, routeInfo } from '../../navigation';

@Component({
  selector:'app-header',standalone:false,
  templateUrl:'./header.component.html',styleUrls:['./header.component.scss']
})
export class HeaderComponent {
  readonly appearance = inject(Appearance);
  @Input() route = routeInfo('/');
  @Input() expanded = true;
  @Input() account = 'Account';
  @Output() switchingSideBar = new EventEmitter<void>();
  @Output() logout = new EventEmitter<void>();
  @ViewChild('finder') finder: ElementRef<HTMLDialogElement>;
  @ViewChild('query') query: ElementRef<HTMLInputElement>;
  matches = destinations;

  @HostListener('document:keydown',['$event'])
  shortcut(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open], [aria-modal=true]')) {
      event.preventDefault();
      this.openSearch();
    }
  }

  openSearch() {
    this.query.nativeElement.value = '';
    this.matches = destinations;
    this.finder.nativeElement.showModal();
    this.query.nativeElement.focus();
  }

  search(term: string) {
    this.matches = destinations.filter(item => item.name.toLowerCase().includes(term.trim().toLowerCase()));
  }
}
