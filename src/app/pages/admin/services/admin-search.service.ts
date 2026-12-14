import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AdminSearchService {
  private readonly querySignal = signal('');
  readonly query = this.querySignal.asReadonly();

  setQuery(value: string): void {
    this.querySignal.set(value);
  }

  clear(): void {
    this.querySignal.set('');
  }
}
