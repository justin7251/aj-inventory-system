import { Injectable } from '@angular/core';
import { Firestore, addDoc, serverTimestamp, QueryConstraint, collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable, firstValueFrom, of, switchMap } from 'rxjs';
import { AuthService } from '../../services/auth.service';

@Injectable({ providedIn: 'root' })
export class InventoryDataService {
  constructor(private firestore: Firestore, private auth: AuthService) {}

  async requireUserId(): Promise<string> {
    const userId = await firstValueFrom(this.auth.getCurrentUserId());
    if (!userId) {
      throw new Error('Sign in to access inventory.');
    }
    return userId;
  }

  async addRecord(fields: object) {
    const userId = await this.requireUserId();
    return addDoc(collection(this.firestore, 'records'), { ...fields, userId, created: serverTimestamp() });
  }

  key(userId: string, kind: 'sku' | 'ebay', value: string) {
    return doc(this.firestore, 'users', userId, 'inventoryKeys', kind + '-' + encodeURIComponent(value));
  }

  ownedQuery(path: string, userId: string, ...constraints: QueryConstraint[]) {
    return query(collection(this.firestore, path), where('userId', '==', userId), ...constraints);
  }

  list<T>(path: string, ...constraints: QueryConstraint[]): Observable<T[]> {
    return this.auth.getCurrentUserId().pipe(
      switchMap(userId => userId
        ? collectionData(this.ownedQuery(path, userId, ...constraints), { idField: 'id' }) as Observable<T[]>
        : of([]))
    );
  }
}
