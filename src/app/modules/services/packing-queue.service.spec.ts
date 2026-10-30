import { firstValueFrom, of } from 'rxjs';
import { Timestamp } from '@angular/fire/firestore';
import { InventoryDataService } from './inventory-data.service';
import { PackingQueueService } from './packing-queue.service';

describe('PackingQueueService', () => {
  it('reads through the account-scoped inventory data service', async () => {
    const data = jasmine.createSpyObj<InventoryDataService>('InventoryDataService', ['list']);
    const service = new PackingQueueService(undefined, data);
    data.list.and.returnValue(of([{ id: 'old', creationDate: Timestamp.fromMillis(1000) }, { id: 'new', creationDate: Timestamp.fromMillis(2000) }]));
    expect((await firstValueFrom(service.getAllPackingItems())).map(item => item.id)).toEqual(['new', 'old']);
    expect(data.list).toHaveBeenCalledWith('packingQueue');
  });
});
