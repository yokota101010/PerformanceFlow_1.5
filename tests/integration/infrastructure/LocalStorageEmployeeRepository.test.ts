import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EMPLOYEE_ERROR_CODES,
  Employee,
  EmployeeDomainError,
} from '../../../src/domain/models';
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

describe('LocalStorageEmployeeRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('初回起動時（ストレージ空）は0件・カウンタ0で開始し、最初の採番はEMP001となる', async () => {
    const repo = RepositoryRegistry.getEmployeeRepository();

    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeLastSequence()).toBe(0);
    expect(await repo.nextIdentity()).toBe('EMP001');
    expect(RepositoryRegistry.getEmployeeStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('保存したデータと単調増加カウンタが永続化され、削除後もカウンタを維持して復元される', async () => {
    const repo = RepositoryRegistry.getEmployeeRepository();
    const e1 = Employee.create({ employeeId: 'EMP001', employeeName: '社員A' });
    const e2 = Employee.create({ employeeId: 'EMP002', employeeName: '社員B' });
    await repo.save(e2);
    await repo.save(e1);
    await repo.delete('EMP002');

    // リロード相当の再初期化
    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloaded = RepositoryRegistry.getEmployeeRepository();

    expect((await reloaded.findAll()).map((e) => e.toProps())).toEqual([
      { employeeId: 'EMP001', employeeName: '社員A' },
    ]);
    expect(RepositoryRegistry.getEmployeeLastSequence()).toBe(2);
    expect(await reloaded.nextIdentity()).toBe('EMP003');
  });

  it('正本シードデータ投入時はカウンタが同期され、単価履歴・工数参照データも復元される', async () => {
    RepositoryRegistry.seedEmployees(
      SEED_EMPLOYEES,
      SEED_EMPLOYEE_HOURLY_RATES,
      SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
    );

    RepositoryRegistry.useLocalStorage(mockStorage);
    const empRepo = RepositoryRegistry.getEmployeeRepository();
    const rateRepo = RepositoryRegistry.getEmployeeHourlyRateRepository();
    const workRepo = RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();

    expect((await empRepo.findAll()).map((e) => e.toProps())).toEqual(SEED_EMPLOYEES);
    expect(await empRepo.nextIdentity()).toBe('EMP003');
    expect(await rateRepo.existsByEmployeeId('EMP001')).toBe(true);
    expect(await rateRepo.findByEmployeeId('EMP001')).toHaveLength(2);
    expect(await workRepo.existsByEmployeeId('EMP002')).toBe(true);
    expect(await workRepo.findByEmployeeId('EMP002')).toHaveLength(4);
    expect(await rateRepo.existsByEmployeeId('EMP999')).toBe(false);
    expect(await workRepo.existsByEmployeeId('EMP999')).toBe(false);
  });

  it('採番上限（EMP999）超過時に EMPLOYEE_ID_EXHAUSTED エラーを送出する', async () => {
    RepositoryRegistry.seedEmployees(
      [{ employeeId: 'EMP999', employeeName: '上限社員' }],
      [],
      [],
      999,
    );
    const repo = RepositoryRegistry.getEmployeeRepository();

    await expect(repo.nextIdentity()).rejects.toThrow(EmployeeDomainError);
    await expect(repo.nextIdentity()).rejects.toMatchObject({
      code: EMPLOYEE_ERROR_CODES.EMPLOYEE_ID_EXHAUSTED,
    });
  });

  it('破損したJSON・不正スキーマが保存されていた場合、クラッシュせず空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.EMPLOYEES, '{broken');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getEmployeeRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeStorageStatus().mode).toBe('inMemoryFallback');

    mockStorage.setItem(
      STORAGE_KEYS.EMPLOYEES,
      JSON.stringify({ version: 99, lastSequence: 0, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getEmployeeRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeStorageStatus().mode).toBe('inMemoryFallback');

    // 破損した参照系JSONでも安全に空扱い
    mockStorage.setItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES, '{invalid');
    mockStorage.setItem(STORAGE_KEYS.MONTHLY_EMPLOYEE_WORK_HOURS, '{invalid');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getEmployeeHourlyRateRepository().existsByEmployeeId('EMP001')).toBe(false);
    expect(await RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository().existsByEmployeeId('EMP001')).toBe(false);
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
    const repo = RepositoryRegistry.getEmployeeRepository();
    expect(RepositoryRegistry.getEmployeeStorageStatus().mode).toBe('inMemoryFallback');

    await repo.save(Employee.create({ employeeId: 'EMP001', employeeName: 'フォールバック社員' }));
    expect((await repo.findById('EMP001'))?.employeeName).toBe('フォールバック社員');
  });

  it('clearAll と inspectLocalStorage で社員系データの観測・初期化ができる', async () => {
    RepositoryRegistry.seedEmployees(
      SEED_EMPLOYEES,
      SEED_EMPLOYEE_HOURLY_RATES,
      SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
    );
    const snapshot = RepositoryRegistry.inspectLocalStorage();
    expect(snapshot.employeesRaw).toContain('EMP001');
    expect(snapshot.employeeHourlyRatesRaw).toContain('10000');
    expect(snapshot.monthlyEmployeeWorkHoursRaw).toContain('CN001');

    RepositoryRegistry.clearAll();
    expect(await RepositoryRegistry.getEmployeeRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getEmployeeLastSequence()).toBe(0);
    expect(RepositoryRegistry.inspectLocalStorage().employeesRaw).toBeNull();
  });
});
