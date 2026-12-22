import { DEFAULT_QUARTERS, Quarter } from '../../domain/models';
import type { QuarterInput, QuarterProps } from '../../domain/models';
import type { QuarterRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredQuartersPayload {
  readonly version: number;
  readonly items: readonly QuarterProps[];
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

function isValidQuarterInput(value: unknown): value is QuarterInput {
  return (
    isRecord(value) &&
    typeof value['quarterCode'] === 'string' &&
    typeof value['halfYearType'] === 'string' &&
    typeof value['periodLabel'] === 'string'
  );
}

/**
 * 本番用 LocalStorage Quarter リポジトリ
 * - 単一キー `performanceflow:quarters` に `{ version, items }` をアトミック永続化する
 * - Option B 準拠：キー未存在の本番初回起動時のみ標準 4 件（DEFAULT_QUARTERS）を自動初期投入・永続化する
 * - ユーザーが明示的に全件削除した状態（`items: []` 保存済み）はそのまま 0 件として復元し再投入しない
 * - LocalStorage 例外・破損 JSON / 不正スキーマ検出時はインメモリへ安全フォールバックし警告状態を保持する
 */
export class LocalStorageQuarterRepository implements QuarterRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, Quarter>();
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async findAll(): Promise<readonly Quarter[]> {
    return Array.from(this.items.values()).sort(Quarter.compare);
  }

  async findById(quarterCode: string): Promise<Quarter | null> {
    return this.items.get(quarterCode) ?? null;
  }

  async save(quarter: Quarter): Promise<void> {
    this.items.set(quarter.quarterCode, quarter);
    this.persistToStorage();
  }

  async delete(quarterCode: string): Promise<void> {
    this.items.delete(quarterCode);
    this.persistToStorage();
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  seed(quarters: readonly QuarterProps[]): void {
    this.items.clear();
    for (const props of quarters) {
      const entity = Quarter.create(props);
      this.items.set(entity.quarterCode, entity);
    }
    this.persistToStorage();
  }

  clear(): void {
    this.items.clear();
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.QUARTERS);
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
      return this.storage.getItem(STORAGE_KEYS.QUARTERS);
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
      raw = this.storage.getItem(STORAGE_KEYS.QUARTERS);
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.ACCESS_FAILED);
      return;
    }

    // キー未存在＝本番初回起動時のみ標準 4 件（1Q〜4Q）を自動初期投入・永続化
    if (raw === null) {
      this.items.clear();
      for (const props of DEFAULT_QUARTERS) {
        const entity = Quarter.create(props);
        this.items.set(entity.quarterCode, entity);
      }
      this.status = INITIAL_STORAGE_STATUS;
      this.persistToStorage();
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

      const loadedItems = new Map<string, Quarter>();
      for (const rawItem of parsed['items']) {
        if (!isValidQuarterInput(rawItem)) {
          this.items.clear();
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = Quarter.create(rawItem);
        loadedItems.set(entity.quarterCode, entity);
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

    const payload: StoredQuartersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: Array.from(this.items.values())
        .sort(Quarter.compare)
        .map((quarter) => quarter.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.QUARTERS, JSON.stringify(payload));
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
