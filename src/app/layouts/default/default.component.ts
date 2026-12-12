import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { routeInfo } from '../../shared/navigation';

@Component({
  standalone:false,
  templateUrl:'./default.component.html',
  styleUrls:['./default.component.scss']
})
export class DefaultComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  readonly user$ = this.auth.currentUser$;
  route = routeInfo(this.router.url);
  mobile = innerWidth < 768;
  collapsed = innerWidth < 1100;
  error = '';
  @ViewChild('drawer') drawer?: ElementRef<HTMLDialogElement>;
  @ViewChild('main') main?: ElementRef<HTMLElement>;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.route = routeInfo(event.urlAfterRedirects);
        document.title = this.route.name + ' | AJ Fulfillment';
        this.drawer?.nativeElement.close();
        this.main?.nativeElement.focus();
        window.scrollTo(0, 0);
      }
    });
  }

  @HostListener('window:resize')
  resize() {
    const mobile = innerWidth < 768;
    if (!mobile) this.drawer?.nativeElement.close();
    if (mobile !== this.mobile || (this.tablet !== (innerWidth < 1100))) {
      this.collapsed = innerWidth < 1100;
    }
    this.mobile = mobile;
    this.tablet = innerWidth < 1100;
  }
  private tablet = innerWidth < 1100;

  sideBarToggler() {
    if (this.mobile) this.drawer.nativeElement.showModal();
    else this.collapsed = !this.collapsed;
  }

  async signOut() {
    try {
      await this.auth.logout();
      await this.router.navigate(['/login']);
    } catch {
      this.error = 'Could not sign out. Please try again.';
    }
  }
}
