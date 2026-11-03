import { InventoryDataService } from './inventory-data.service';
import { ItemService } from './item.service';

describe('ItemService', () => {
  const record = { name: 'Test record', product_no: 'PN001', cost: 10, selling_price: 20 };
  let inventory: jasmine.SpyObj<InventoryDataService>;
  let service: ItemService;

  beforeEach(() => {
    inventory = jasmine.createSpyObj('InventoryDataService', ['addRecord']);
    service = new ItemService(inventory);
  });

  it('passes only record fields to the account-scoped writer', async () => {
    const input = { ...record, userId: 'other' };
    await service.addRecord(input);
    expect(inventory.addRecord).toHaveBeenCalledOnceWith(record);
  });

  it('returns the saved document reference', async () => {
    const result = Promise.resolve({ id: 'newRecordId123' });
    inventory.addRecord.and.returnValue(result as ReturnType<InventoryDataService['addRecord']>);
    expect((await service.addRecord(record)).id).toBe('newRecordId123');
  });

  it('propagates write errors', async () => {
    inventory.addRecord.and.rejectWith(new Error('Firestore error'));
    await expectAsync(service.addRecord(record)).toBeRejectedWithError('Firestore error');
  });
});
