import { EmployeeHourlyRate } from '../../domain/models';
import type { EmployeeHourlyRateProps } from '../../domain/models';
import type { EmployeeHourlyRateRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredRatesPayload {
  readonly version: number;
  readonly items: readonly EmployeeHourlyRateProps[];
}

const STORAGE_FALLBACK_MESSAGES = {
  ACCESS_FAILED:
    'ブラウザストレージ（LocalStorage）へアクセスできないため、一時的にメモリ保持モードで動作しています（画面再読み込み後はデータが保持されません）。',
  CORRUPTED_DATA:
    'ブラウザストレージの保存データが破損していたため、安全に空状態へフォールバックしました。',
  WRITE_FAILED:
    'ブラウザストレージへの保存に失敗したため、一時的にメモリ保持モードで動作しています。',
} as const;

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
 * 本番用 LocalStorage EmployeeHourlyRate リポジトリ
 * - 単一キー `performanceflow:employee-hourly-rates` に `{ version, items }` で独立属性のみアトミック永続化する
 * - 論理従属属性 `effectiveEndDate` は一切永続化しない（参照時にドメイン層でオンデマンド算出）
 * - S02 の参照契約（existsByEmployeeId / findByEmployeeId）および保存スキーマと完全後方互換
 */
export class LocalStorageEmployeeHourlyRateRepository implements EmployeeHourlyRateRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, EmployeeHourlyRate>();
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async findAll(): Promise<readonly EmployeeHourlyRate[]> {
    return Array.from(this.items.values()).sort(EmployeeHourlyRate.compare);
  }

  async findByKey(employeeId: string, startMonth: string): Promise<EmployeeHourlyRate | null> {
    return this.items.get(EmployeeHourlyRate.compositeKey(employeeId, startMonth)) ?? null;
  }

  async save(rate: EmployeeHourlyRate): Promise<void> {
    this.items.set(EmployeeHourlyRate.compositeKey(rate.employeeId, rate.startMonth), rate);
    this.persistToStorage();
  }

  async delete(employeeId: string, startMonth: string): Promise<void> {
    this.items.delete(EmployeeHourlyRate.compositeKey(employeeId, startMonth));
    this.persistToStorage();
  }

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    for (const rate of this.items.values()) {
      if (rate.employeeId === employeeId) {
        return true;
      }
    }
    return false;
  }

  async findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]> {
    return Array.from(this.items.values())
      .filter((rate) => rate.employeeId === employeeId)
      .sort(EmployeeHourlyRate.compare)
      .map((rate) => rate.toProps());
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  seed(rates: readonly EmployeeHourlyRateProps[]): void {
    this.items.clear();
    for (const props of rates) {
      const entity = EmployeeHourlyRate.create(props);
      this.items.set(EmployeeHourlyRate.compositeKey(entity.employeeId, entity.startMonth), entity);
    }
    this.persistToStorage();
  }

  clear(): void {
    this.items.clear();
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
      this.status = INITIAL_STORAGE_STATUS;
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.WRITE_FAILED);
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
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
      this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
      return null;
    }
  }

  private loadFromStorage(): void {
    if (!this.storage) {
      if (this.status.mode === 'localStorage') {
        this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
      }
      return;
    }

    let raw: string | null;
    try {
      raw = this.storage.getItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES);
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
      return;
    }

    if (raw === null) {
      this.items.clear();
      this.status = INITIAL_STORAGE_STATUS;
      return;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        parsed['version'] !== STORAGE_SCHEMA_VERSION ||
        !Array.isArray(parsed['items'])
      ) {
        this.items.clear();
        this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
        return;
      }

      const loadedItems = new Map<string, EmployeeHourlyRate>();
      for (const rawItem of parsed['items']) {
        if (!isValidRateProps(rawItem)) {
          this.items.clear();
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = EmployeeHourlyRate.create(rawItem);
        loadedItems.set(
          EmployeeHourlyRate.compositeKey(entity.employeeId, entity.startMonth),
          entity,
        );
      }

      this.items.clear();
      for (const [key, value] of loadedItems.entries()) {
        this.items.set(key, value);
      }
      this.status = INITIAL_STORAGE_STATUS;
    } catch {
      this.items.clear();
      this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.WRITE_FAILED);
      return;
    }

    const payload: StoredRatesPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: Array.from(this.items.values())
        .sort(EmployeeHourlyRate.compare)
        .map((rate) => rate.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.EMPLOYEE_HOURLY_RATES, JSON.stringify(payload));
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.WRITE_FAILED);
    }
  }

  private setFallback(warningMessage: string): void {
    this.status = {
      mode: 'inMemoryFallback',
      warningMessage,
    };
  }
}
