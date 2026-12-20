import type { MatterProps } from '../../domain/models';
import type { MatterRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredMattersPayload {
  readonly version: number;
  readonly items: readonly MatterProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidMatterProps(value: unknown): value is MatterProps {
  return (
    isRecord(value) &&
    typeof value['projectId'] === 'string' &&
    typeof value['matterId'] === 'string' &&
    typeof value['matterName'] === 'string' &&
    typeof value['startDate'] === 'string' &&
    typeof value['endDate'] === 'string'
  );
}

/**
 * S01 における本番用 LocalStorage Matter 参照専用リポジトリ
 * - data-model.md の Matter.projectId 参照整合性確認を提供する
 */
export class LocalStorageMatterRepository implements MatterRepository {
  private readonly storage: Storage | null;
  private items: readonly MatterProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByProjectId(projectId: string): Promise<boolean> {
    return this.items.some((matter) => matter.projectId === projectId);
  }

  async findByProjectId(projectId: string): Promise<readonly MatterProps[]> {
    return this.items.filter((matter) => matter.projectId === projectId);
  }

  /** デバッグ・テスト用：参照対象の案件シードデータを投入する */
  seed(matters: readonly MatterProps[]): void {
    this.items = matters.map((matter) => ({ ...matter }));
    this.persistToStorage();
  }

  /** デバッグ・テスト用：案件データを初期化する */
  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.MATTERS);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.MATTERS);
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
      const raw = this.storage.getItem(STORAGE_KEYS.MATTERS);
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
      const validItems = parsed['items'].filter(isValidMatterProps);
      this.items = validItems;
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredMattersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.MATTERS, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
