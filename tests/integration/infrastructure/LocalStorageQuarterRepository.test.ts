import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_QUARTERS, Quarter } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { STORAGE_KEYS } from '../../../src/infrastructure/persistence/storageKeys';
import { SEED_QUARTERS } from '../../fixtures/seedData';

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

describe('LocalStorageQuarterRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('本番初回起動時（キー未存在）は標準4件（1Q〜4Q）を自動初期投入・永続化する', async () => {
    const repo = RepositoryRegistry.getQuarterRepository();

    expect((await repo.findAll()).map((q) => q.toProps())).toEqual(DEFAULT_QUARTERS);
    expect(RepositoryRegistry.getQuarterStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
    expect(mockStorage.getItem(STORAGE_KEYS.QUARTERS)).toContain('1Q');
    expect(mockStorage.getItem(STORAGE_KEYS.QUARTERS)).toContain('4Q');
  });

  it('更新・削除が永続化され、再読み込み後も最新状態が復元される', async () => {
    const repo = RepositoryRegistry.getQuarterRepository();
    await repo.save(
      Quarter.create({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: 'YYYY年4月〜6月（改訂）',
      }),
    );
    await repo.delete('4Q');

    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getQuarterRepository();

    expect((await reloaded.findAll()).map((q) => q.quarterCode)).toEqual(['1Q', '2Q', '3Q']);
    expect((await reloaded.findById('1Q'))?.periodLabel).toBe('YYYY年4月〜6月（改訂）');
    expect(await reloaded.findById('4Q')).toBeNull();
  });

  it('明示的に全件削除した場合は空配列を保存し、次回起動時に無断再投入しない', async () => {
    const repo = RepositoryRegistry.getQuarterRepository();
    for (const code of ['1Q', '2Q', '3Q', '4Q'] as const) {
      await repo.delete(code);
    }

    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getQuarterRepository();

    expect(await reloaded.findAll()).toEqual([]);
    expect(RepositoryRegistry.getQuarterStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('破損したJSON・不正スキーマ・矛盾データが保存されていた場合、安全に空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.QUARTERS, '{broken');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getQuarterRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getQuarterStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.QUARTERS,
      JSON.stringify({ version: 99, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getQuarterStorageStatus().mode).toBe('inMemoryFallback');

    // 不正型・整合性矛盾（1Q に 下期）
    mockStorage.setItem(
      STORAGE_KEYS.QUARTERS,
      JSON.stringify({
        version: 1,
        items: [{ quarterCode: '1Q', halfYearType: '下期', periodLabel: '不正データ' }],
      }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getQuarterRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getQuarterStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.QUARTERS,
      JSON.stringify({ version: 1, items: [{ quarterCode: 123 }] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getQuarterStorageStatus().mode).toBe('inMemoryFallback');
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
    const repo = RepositoryRegistry.getQuarterRepository();
    expect(RepositoryRegistry.getQuarterStorageStatus().mode).toBe('inMemoryFallback');

    await repo.save(
      Quarter.create({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: 'フォールバック期間',
      }),
    );
    expect((await repo.findById('1Q'))?.periodLabel).toBe('フォールバック期間');
  });

  it('seedQuarters・clearAll・inspectLocalStorage で観測と初期化ができる', async () => {
    RepositoryRegistry.seedQuarters(SEED_QUARTERS);
    const snapshot = RepositoryRegistry.inspectLocalStorage();
    expect(snapshot.quartersRaw).toContain('1Q');

    RepositoryRegistry.clearAll();
    expect(await RepositoryRegistry.getQuarterRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.inspectLocalStorage().quartersRaw).toBeNull();
  });
});
