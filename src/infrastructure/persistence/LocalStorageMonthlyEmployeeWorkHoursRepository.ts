import type { MonthlyEmployeeWorkHoursProps } from '../../domain/models';
import type { MonthlyEmployeeWorkHoursRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredWorkHoursPayload {
  readonly version: number;
  readonly items: readonly MonthlyEmployeeWorkHoursProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidWorkHoursProps(value: unknown): value is MonthlyEmployeeWorkHoursProps {
  return (
    isRecord(value) &&
    typeof value['contractId'] === 'string' &&
    typeof value['employeeId'] === 'string' &&
    typeof value['yearMonth'] === 'string' &&
    typeof value['workHours'] === 'number'
  );
}

/**
 * S02 における本番用 LocalStorage MonthlyEmployeeWorkHours 参照専用リポジトリ
 * - data-model.md の MonthlyEmployeeWorkHours.employeeId 参照整合性確認を提供する
 */
export class LocalStorageMonthlyEmployeeWorkHoursRepository
  implements MonthlyEmployeeWorkHoursRepository
{
  private readonly storage: Storage | null;
  private items: readonly MonthlyEmployeeWorkHoursProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    return this.items.some((entry) => entry.employeeId === employeeId);
  }

  async findByEmployeeId(employeeId: string): Promise<readonly MonthlyEmployeeWorkHoursProps[]> {
    return this.items.filter((entry) => entry.employeeId === employeeId);
  }

  seed(entries: readonly MonthlyEmployeeWorkHoursProps[]): void {
    this.items = entries.map((entry) => ({ ...entry }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.MONTHLY_EMPLOYEE_WORK_HOURS);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.MONTHLY_EMPLOYEE_WORK_HOURS);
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
      const raw = this.storage.getItem(STORAGE_KEYS.MONTHLY_EMPLOYEE_WORK_HOURS);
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
      this.items = parsed['items'].filter(isValidWorkHoursProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredWorkHoursPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.MONTHLY_EMPLOYEE_WORK_HOURS, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
