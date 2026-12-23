import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeHourlyRate } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { STORAGE_KEYS } from '../../../src/infrastructure/persistence/storageKeys';
import {
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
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

describe('LocalStorageEmployeeHourlyRateRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('初回起動時（ストレージ空）は0件で開始する', async () => {
    const repo = RepositoryRegistry.getEmployeeHourlyRateRepository();

    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('独立属性のみ永続化（論理従属 effectiveEndDate 非保存）し、複合キーでの保存・更新・削除が復元される', async () => {
    const repo = RepositoryRegistry.getEmployeeHourlyRateRepository();
    await repo.save(
      EmployeeHourlyRate.create({
        employeeId: 'EMP001',
        startMonth: '2026-10-01',
        hourlyRate: 11000,
      }),
    );
    await repo.save(
      EmployeeHourlyRate.create({
        employeeId: 'EMP001',
        startMonth: '2026-04-01',
        hourlyRate: 10000,
      }),
    );
    // 単価上書き
    await repo.save(
      EmployeeHourlyRate.create({
        employeeId: 'EMP001',
        startMonth: '2026-10-01',
        hourlyRate: 11500,
      }),
    );

    const raw = mockStorage.getItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('effectiveEndDate');

    await repo.delete('EMP001', '2026-04-01');

    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getEmployeeHourlyRateRepository();

    expect((await reloaded.findAll()).map((r) => r.toProps())).toEqual([
      { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11500 },
    ]);
    expect((await reloaded.findByKey('EMP001', '2026-10-01'))?.hourlyRate).toBe(11500);
    expect(await reloaded.findByKey('EMP001', '2026-04-01')).toBeNull();
    expect(await reloaded.existsByEmployeeId('EMP001')).toBe(true);
    expect(await reloaded.findByEmployeeId('EMP001')).toEqual([
      { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11500 },
    ]);
  });

  it('seedEmployees・clearAll・inspectLocalStorage で S02 互換の投入・観測・初期化ができる', async () => {
    RepositoryRegistry.seedEmployees(
      SEED_EMPLOYEES,
      SEED_EMPLOYEE_HOURLY_RATES,
      SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
    );

    const snapshot = RepositoryRegistry.inspectLocalStorage();
    expect(snapshot.employeeHourlyRatesRaw).toContain('2026-04-01');
    expect(snapshot.employeeHourlyRatesRaw).not.toContain('effectiveEndDate');

    RepositoryRegistry.useLocalStorage(mockStorage);
    const repo = RepositoryRegistry.getEmployeeHourlyRateRepository();
    expect((await repo.findAll()).map((r) => r.toProps())).toEqual(SEED_EMPLOYEE_HOURLY_RATES);

    RepositoryRegistry.clearAll();
    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.inspectLocalStorage().employeeHourlyRatesRaw).toBeNull();
  });

  it('破損したJSON・不正スキーマ・不正単価データが保存されていた場合、安全に空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES, '{broken');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getEmployeeHourlyRateRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.EMPLOYEE_HOURLY_RATES,
      JSON.stringify({ version: 99, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.EMPLOYEE_HOURLY_RATES,
      JSON.stringify({
        version: 1,
        items: [{ employeeId: 'EMP001', startMonth: '2026-04-15', hourlyRate: 10000 }],
      }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.EMPLOYEE_HOURLY_RATES,
      JSON.stringify({ version: 1, items: [{ employeeId: 123 }] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus().mode).toBe('inMemoryFallback');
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
    const repo = RepositoryRegistry.getEmployeeHourlyRateRepository();
    expect(RepositoryRegistry.getEmployeeHourlyRateStorageStatus().mode).toBe('inMemoryFallback');

    await repo.save(
      EmployeeHourlyRate.create({
        employeeId: 'EMP001',
        startMonth: '2026-04-01',
        hourlyRate: 10000,
      }),
    );
    expect((await repo.findByKey('EMP001', '2026-04-01'))?.hourlyRate).toBe(10000);
  });
});
