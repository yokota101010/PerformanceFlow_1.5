import { Employee } from '../../domain/models';
import type { EmployeeProps } from '../../domain/models';
import type { EmployeeRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredEmployeesPayload {
  readonly version: number;
  readonly lastSequence: number;
  readonly items: readonly EmployeeProps[];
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

function isValidEmployeeProps(value: unknown): value is EmployeeProps {
  return (
    isRecord(value) &&
    typeof value['employeeId'] === 'string' &&
    typeof value['employeeName'] === 'string'
  );
}

/**
 * 本番用 LocalStorage Employee リポジトリ
 * - 単一キー `performanceflow:employees` に `{ version, lastSequence, items }` をアトミック永続化する
 * - 本番初回起動（キー未存在）は 0 件（lastSequence: 0）で開始する
 * - data-model.md の Employee.employeeId 単調増加採番を維持し、削除時にカウンタを減算しない
 * - LocalStorage 例外・破損 JSON / 不正スキーマ検出時はインメモリへ安全フォールバックし警告状態を保持する
 */
export class LocalStorageEmployeeRepository implements EmployeeRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, Employee>();
  private lastSequence = 0;
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Employee.formatEmployeeId(nextSequence);
  }

  async findAll(): Promise<readonly Employee[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.employeeId.localeCompare(b.employeeId),
    );
  }

  async findById(employeeId: string): Promise<Employee | null> {
    return this.items.get(employeeId) ?? null;
  }

  async save(employee: Employee): Promise<void> {
    this.items.set(employee.employeeId, employee);
    const seq = Employee.parseSequence(employee.employeeId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
    this.persistToStorage();
  }

  async delete(employeeId: string): Promise<void> {
    this.items.delete(employeeId);
    this.persistToStorage();
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  getLastSequence(): number {
    return this.lastSequence;
  }

  seed(employees: readonly EmployeeProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of employees) {
      const entity = Employee.create(props);
      this.items.set(entity.employeeId, entity);
      const seq = Employee.parseSequence(entity.employeeId);
      if (seq > maxSeq) {
        maxSeq = seq;
      }
    }
    this.lastSequence = Math.max(maxSeq, lastSequence ?? 0);
    this.persistToStorage();
  }

  clear(): void {
    this.items.clear();
    this.lastSequence = 0;
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.EMPLOYEES);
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
      return this.storage.getItem(STORAGE_KEYS.EMPLOYEES);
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
      raw = this.storage.getItem(STORAGE_KEYS.EMPLOYEES);
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
      return;
    }

    if (raw === null) {
      this.items.clear();
      this.lastSequence = 0;
      this.status = INITIAL_STORAGE_STATUS;
      return;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        parsed['version'] !== STORAGE_SCHEMA_VERSION ||
        typeof parsed['lastSequence'] !== 'number' ||
        !Number.isInteger(parsed['lastSequence']) ||
        parsed['lastSequence'] < 0 ||
        !Array.isArray(parsed['items'])
      ) {
        this.items.clear();
        this.lastSequence = 0;
        this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
        return;
      }

      const loadedItems = new Map<string, Employee>();
      let maxSeq = parsed['lastSequence'];

      for (const rawItem of parsed['items']) {
        if (!isValidEmployeeProps(rawItem)) {
          this.items.clear();
          this.lastSequence = 0;
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = Employee.create(rawItem);
        loadedItems.set(entity.employeeId, entity);
        const seq = Employee.parseSequence(entity.employeeId);
        if (seq > maxSeq) {
          maxSeq = seq;
        }
      }

      this.items.clear();
      for (const [key, value] of loadedItems.entries()) {
        this.items.set(key, value);
      }
      this.lastSequence = maxSeq;
      this.status = INITIAL_STORAGE_STATUS;
    } catch {
      this.items.clear();
      this.lastSequence = 0;
      this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.WRITE_FAILED);
      return;
    }

    const payload: StoredEmployeesPayload = {
      version: STORAGE_SCHEMA_VERSION,
      lastSequence: this.lastSequence,
      items: Array.from(this.items.values())
        .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
        .map((employee) => employee.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.EMPLOYEES, JSON.stringify(payload));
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
