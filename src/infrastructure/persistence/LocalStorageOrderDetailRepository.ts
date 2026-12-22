import type { OrderDetailProps } from '../../domain/models';
import type { OrderDetailRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredOrderDetailsPayload {
  readonly version: number;
  readonly items: readonly OrderDetailProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidOrderDetailProps(value: unknown): value is OrderDetailProps {
  return (
    isRecord(value) &&
    typeof value['orderId'] === 'string' &&
    typeof value['memberId'] === 'string' &&
    typeof value['orderManMonths'] === 'number'
  );
}

/**
 * S04 における本番用 LocalStorage OrderDetail 参照専用リポジトリ
 * - data-model.md の OrderDetail.memberId 参照整合性確認を提供する
 */
export class LocalStorageOrderDetailRepository implements OrderDetailRepository {
  private readonly storage: Storage | null;
  private items: readonly OrderDetailProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByMemberId(memberId: string): Promise<boolean> {
    return this.items.some((detail) => detail.memberId === memberId);
  }

  async findByMemberId(memberId: string): Promise<readonly OrderDetailProps[]> {
    return this.items.filter((detail) => detail.memberId === memberId);
  }

  seed(details: readonly OrderDetailProps[]): void {
    this.items = details.map((detail) => ({ ...detail }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.ORDER_DETAILS);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.ORDER_DETAILS);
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
      const raw = this.storage.getItem(STORAGE_KEYS.ORDER_DETAILS);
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
      this.items = parsed['items'].filter(isValidOrderDetailProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredOrderDetailsPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.ORDER_DETAILS, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
