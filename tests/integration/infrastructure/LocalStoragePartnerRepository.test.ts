import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PARTNER_ERROR_CODES,
  Partner,
  PartnerDomainError,
} from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { STORAGE_KEYS } from '../../../src/infrastructure/persistence/storageKeys';
import { SEED_MEMBERS, SEED_ORDERS, SEED_PARTNERS } from '../../fixtures/seedData';

function createMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('LocalStoragePartnerRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('初回起動時（ストレージ空）は0件・カウンタ0で開始し、最初の採番はBP001となる', async () => {
    const repo = RepositoryRegistry.getPartnerRepository();

    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getPartnerLastSequence()).toBe(0);
    expect(await repo.nextIdentity()).toBe('BP001');
    expect(RepositoryRegistry.getPartnerStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('保存したデータと単調増加カウンタが永続化され、削除後もカウンタを維持して復元される', async () => {
    const repo = RepositoryRegistry.getPartnerRepository();
    const p1 = Partner.create({ partnerId: 'BP001', partnerName: 'Ａソフトウェア' });
    const p2 = Partner.create({ partnerId: 'BP002', partnerName: 'Ｂエンジニアリング' });
    await repo.save(p2);
    await repo.save(p1);
    await repo.delete('BP002');

    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getPartnerRepository();

    expect((await reloaded.findAll()).map((p) => p.toProps())).toEqual([
      { partnerId: 'BP001', partnerName: 'Ａソフトウェア' },
    ]);
    expect(RepositoryRegistry.getPartnerLastSequence()).toBe(2);
    expect(await reloaded.nextIdentity()).toBe('BP003');
  });

  it('正本シードデータ投入時はカウンタが同期され、要員・発注の参照データも復元される', async () => {
    RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);

    RepositoryRegistry.useLocalStorage(mockStorage);
    const partnerRepo = RepositoryRegistry.getPartnerRepository();
    const memberRepo = RepositoryRegistry.getMemberRepository();
    const orderRepo = RepositoryRegistry.getOrderRepository();

    expect((await partnerRepo.findAll()).map((p) => p.toProps())).toEqual(SEED_PARTNERS);
    expect(await partnerRepo.nextIdentity()).toBe('BP003');
    expect(await memberRepo.existsByPartnerId('BP001')).toBe(true);
    expect(await memberRepo.findByPartnerId('BP001')).toHaveLength(4);
    expect(await orderRepo.existsByPartnerId('BP002')).toBe(true);
    expect(await orderRepo.findByPartnerId('BP002')).toHaveLength(4);
    expect(await memberRepo.existsByPartnerId('BP999')).toBe(false);
    expect(await orderRepo.existsByPartnerId('BP999')).toBe(false);
  });

  it('採番上限（BP999）超過時に PARTNER_ID_EXHAUSTED エラーを送出する', async () => {
    RepositoryRegistry.seedPartners(
      [{ partnerId: 'BP999', partnerName: '上限発注先' }],
      [],
      [],
      999,
    );
    const repo = RepositoryRegistry.getPartnerRepository();

    await expect(repo.nextIdentity()).rejects.toThrow(PartnerDomainError);
    await expect(repo.nextIdentity()).rejects.toMatchObject({
      code: PARTNER_ERROR_CODES.PARTNER_ID_EXHAUSTED,
    });
  });

  it('破損したJSON・不正スキーマが保存されていた場合、クラッシュせず空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.PARTNERS, '{broken');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getPartnerRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getPartnerStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.PARTNERS,
      JSON.stringify({ version: 99, lastSequence: 0, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getPartnerRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getPartnerStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(STORAGE_KEYS.MEMBERS, '{invalid');
    mockStorage.setItem(STORAGE_KEYS.ORDERS, '{invalid');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getMemberRepository().existsByPartnerId('BP001')).toBe(false);
    expect(await RepositoryRegistry.getOrderRepository().existsByPartnerId('BP001')).toBe(false);
  });

  it('LocalStorage 例外発生時はインメモリ保持へフォールバックし警告状態を設定する', async () => {
    const failingStorage: Storage = {
      ...createMockStorage(),
      getItem: vi.fn(() => {
        throw new Error('SecurityError');
      }),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError');
      }),
      removeItem: vi.fn(() => {
        throw new Error('SecurityError');
      }),
    };

    RepositoryRegistry.useLocalStorage(failingStorage);
    const repo = RepositoryRegistry.getPartnerRepository();
    expect(RepositoryRegistry.getPartnerStorageStatus().mode).toBe('inMemoryFallback');

    await repo.save(Partner.create({ partnerId: 'BP001', partnerName: 'フォールバック発注先' }));
    expect((await repo.findById('BP001'))?.partnerName).toBe('フォールバック発注先');
  });

  it('clearAll と inspectLocalStorage で発注先系データの観測・初期化ができる', async () => {
    RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
    const snapshot = RepositoryRegistry.inspectLocalStorage();
    expect(snapshot.partnersRaw).toContain('BP001');
    expect(snapshot.membersRaw).toContain('MEM001');
    expect(snapshot.ordersRaw).toContain('ORD001');

    RepositoryRegistry.clearAll();
    expect(await RepositoryRegistry.getPartnerRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getPartnerLastSequence()).toBe(0);
    expect(RepositoryRegistry.inspectLocalStorage().partnersRaw).toBeNull();
  });
});
