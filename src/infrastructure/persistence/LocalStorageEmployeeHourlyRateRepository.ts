import type { EmployeeHourlyRateProps } from '../../domain/models';
import type { EmployeeHourlyRateRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredRatesPayload {
  readonly version: number;
  readonly items: readonly EmployeeHourlyRateProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidRateProps(value: unknown): value is EmployeeHourlyRateProps {
  return (
    isRecord(value) &&
    typeof value['employeeId'] === 'string' &&
    typeof value['startMonth'] === 'string' &&
    typeof value['hourlyRate'] === 'number'
  );
}

/**
 * S02 における本番用 LocalStorage EmployeeHourlyRate 参照専用リポジトリ
 * - data-model.md の EmployeeHourlyRate.employeeId 参照整合性確認を提供する
 */
export class LocalStorageEmployeeHourlyRateRepository implements EmployeeHourlyRateRepository {
  private readonly storage: Storage | null;
  private items: readonly EmployeeHourlyRateProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    return this.items.some((rate) => rate.employeeId === employeeId);
  }

  async findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]> {
    return this.items.filter((rate) => rate.employeeId === employeeId);
  }

  seed(rates: readonly EmployeeHourlyRateProps[]): void {
    this.items = rates.map((rate) => ({ ...rate }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
    } catch {
      return null;
    }
  }

  private resolveBrowserStorage(): Storage | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
      return null;
    } catch {
      return null;
    }
  }

  private loadFromStorage(): void {
    if (!this.storage) {
      this.items = [];
      return;
    }
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
      if (raw === null) {
        this.items = [];
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        parsed['version'] !== STORAGE_SCHEMA_VERSION ||
        !Array.isArray(parsed['items'])
      ) {
        this.items = [];
        return;
      }
      this.items = parsed['items'].filter(isValidRateProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredRatesPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
