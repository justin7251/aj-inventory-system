import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Appearance {
  dark = false;

  constructor() {
    try { this.dark = localStorage.getItem('aj-theme') === 'dark'; } catch { /* Storage may be disabled. */ }
    this.apply();
  }

  toggle() {
    this.dark = !this.dark;
    this.apply();
    try { localStorage.setItem('aj-theme', document.documentElement.dataset.theme); } catch { /* Session only. */ }
  }

  private apply() {
    document.documentElement.dataset.theme = this.dark ? 'dark' : 'light';
  }
}
