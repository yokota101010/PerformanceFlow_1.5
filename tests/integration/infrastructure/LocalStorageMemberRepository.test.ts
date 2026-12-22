import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MEMBER_ERROR_CODES,
  Member,
  MemberDomainError,
} from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { STORAGE_KEYS } from '../../../src/infrastructure/persistence/storageKeys';
import {
  SEED_MEMBERS,
  SEED_MEMBER_MONTHLY_RATES,
  SEED_ORDER_DETAILS,
  SEED_PARTNERS,
} from '../../fixtures/seedData';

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

describe('LocalStorageMemberRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('初回起動時（ストレージ空）は0件・カウンタ0で開始し、最初の採番はMEM001となる', async () => {
    const repo = RepositoryRegistry.getMemberRepository();

    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getMemberLastSequence()).toBe(0);
    expect(await repo.nextIdentity()).toBe('MEM001');
    expect(RepositoryRegistry.getMemberStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('保存したデータと単調増加カウンタが永続化され、削除後もカウンタを維持して復元される', async () => {
    const repo = RepositoryRegistry.getMemberRepository();
    const m1 = Member.create({ memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' });
    const m2 = Member.create({ memberId: 'MEM002', partnerId: 'BP002', memberName: '西郷隆盛' });
    await repo.save(m2);
    await repo.save(m1);
    await repo.delete('MEM002');

    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getMemberRepository();

    expect((await reloaded.findAll()).map((m) => m.toProps())).toEqual([
      { memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' },
    ]);
    expect(RepositoryRegistry.getMemberLastSequence()).toBe(2);
    expect(await reloaded.nextIdentity()).toBe('MEM003');
    expect(await reloaded.existsByPartnerId('BP001')).toBe(true);
    expect(await reloaded.existsByPartnerId('BP002')).toBe(false);
    expect(await reloaded.findByPartnerId('BP001')).toEqual([
      { memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' },
    ]);
  });

  it('S03 時代の旧スキーマ（lastSequence 未保持）から後方互換ロードし最大連番を自動補完する', async () => {
    mockStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify({
        version: 1,
        items: [
          { memberId: 'MEM002', partnerId: 'BP001', memberName: '高杉晋作' },
          { memberId: 'MEM005', partnerId: 'BP001', memberName: '岡田以蔵' },
        ],
      }),
    );

    RepositoryRegistry.useLocalStorage(mockStorage);
    const repo = RepositoryRegistry.getMemberRepository();

    expect((await repo.findAll()).map((m) => m.memberId)).toEqual(['MEM002', 'MEM005']);
    expect(RepositoryRegistry.getMemberLastSequence()).toBe(5);
    expect(await repo.nextIdentity()).toBe('MEM006');
    expect(RepositoryRegistry.getMemberStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('正本シードデータ投入時はカウンタが同期され、単価履歴・注文明細の参照データも復元される', async () => {
    RepositoryRegistry.seedMembers(
      SEED_PARTNERS,
      SEED_MEMBERS,
      SEED_MEMBER_MONTHLY_RATES,
      SEED_ORDER_DETAILS,
    );

    RepositoryRegistry.useLocalStorage(mockStorage);
    const memberRepo = RepositoryRegistry.getMemberRepository();
    const rateRepo = RepositoryRegistry.getMemberMonthlyRateRepository();
    const detailRepo = RepositoryRegistry.getOrderDetailRepository();

    expect((await memberRepo.findAll()).map((m) => m.toProps())).toEqual(SEED_MEMBERS);
    expect(await memberRepo.nextIdentity()).toBe('MEM006');
    expect(await rateRepo.existsByMemberId('MEM001')).toBe(true);
    expect(await rateRepo.findByMemberId('MEM001')).toHaveLength(2);
    expect(await detailRepo.existsByMemberId('MEM003')).toBe(true);
    expect(await detailRepo.findByMemberId('MEM003')).toHaveLength(4);
    expect(await rateRepo.existsByMemberId('MEM999')).toBe(false);
    expect(await detailRepo.existsByMemberId('MEM999')).toBe(false);
  });

  it('採番上限（MEM999）超過時に MEMBER_ID_EXHAUSTED エラーを送出する', async () => {
    RepositoryRegistry.seedMembers(
      SEED_PARTNERS,
      [{ memberId: 'MEM999', partnerId: 'BP001', memberName: '上限要員' }],
      [],
      [],
      999,
    );
    const repo = RepositoryRegistry.getMemberRepository();

    await expect(repo.nextIdentity()).rejects.toThrow(MemberDomainError);
    await expect(repo.nextIdentity()).rejects.toMatchObject({
      code: MEMBER_ERROR_CODES.MEMBER_ID_EXHAUSTED,
    });
  });

  it('破損したJSON・不正スキーマが保存されていた場合、クラッシュせず空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.MEMBERS, '{broken');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getMemberRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getMemberStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify({ version: 99, lastSequence: 0, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getMemberRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getMemberStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify({ version: 1, lastSequence: -1, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getMemberStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify({ version: 1, lastSequence: 1, items: [{ memberId: 'BAD' }] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getMemberStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(STORAGE_KEYS.MEMBER_MONTHLY_RATES, '{invalid');
    mockStorage.setItem(STORAGE_KEYS.ORDER_DETAILS, '{invalid');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getMemberMonthlyRateRepository().existsByMemberId('MEM001')).toBe(
      false,
    );
    expect(await RepositoryRegistry.getOrderDetailRepository().existsByMemberId('MEM001')).toBe(
      false,
    );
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
    const repo = RepositoryRegistry.getMemberRepository();
    expect(RepositoryRegistry.getMemberStorageStatus().mode).toBe('inMemoryFallback');

    await repo.save(
      Member.create({ memberId: 'MEM001', partnerId: 'BP001', memberName: 'フォールバック要員' }),
    );
    expect((await repo.findById('MEM001'))?.memberName).toBe('フォールバック要員');
  });

  it('clearAll と inspectLocalStorage で要員系データの観測・初期化ができる', async () => {
    RepositoryRegistry.seedMembers(
      SEED_PARTNERS,
      SEED_MEMBERS,
      SEED_MEMBER_MONTHLY_RATES,
      SEED_ORDER_DETAILS,
    );
    const snapshot = RepositoryRegistry.inspectLocalStorage();
    expect(snapshot.membersRaw).toContain('MEM001');
    expect(snapshot.memberMonthlyRatesRaw).toContain('1000000');
    expect(snapshot.orderDetailsRaw).toContain('ORD001');

    RepositoryRegistry.clearAll();
    expect(await RepositoryRegistry.getMemberRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getMemberLastSequence()).toBe(0);
    expect(RepositoryRegistry.inspectLocalStorage().membersRaw).toBeNull();
    expect(RepositoryRegistry.inspectLocalStorage().memberMonthlyRatesRaw).toBeNull();
    expect(RepositoryRegistry.inspectLocalStorage().orderDetailsRaw).toBeNull();
  });
});
