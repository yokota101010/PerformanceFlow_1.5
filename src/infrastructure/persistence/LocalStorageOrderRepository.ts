import type { OrderProps } from '../../domain/models';
import type { OrderRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredOrdersPayload {
  readonly version: number;
  readonly items: readonly OrderProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidOrderProps(value: unknown): value is OrderProps {
  return (
    isRecord(value) &&
    typeof value['orderId'] === 'string' &&
    typeof value['contractId'] === 'string' &&
    typeof value['partnerId'] === 'string' &&
    typeof value['yearMonth'] === 'string'
  );
}

/**
 * S03 における本番用 LocalStorage Order 参照専用リポジトリ
 * - data-model.md の Order.partnerId 参照整合性確認を提供する
 */
export class LocalStorageOrderRepository implements OrderRepository {
  private readonly storage: Storage | null;
  private items: readonly OrderProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    return this.items.some((order) => order.partnerId === partnerId);
  }

  async findByPartnerId(partnerId: string): Promise<readonly OrderProps[]> {
    return this.items.filter((order) => order.partnerId === partnerId);
  }

  seed(orders: readonly OrderProps[]): void {
    this.items = orders.map((order) => ({ ...order }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.ORDERS);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.ORDERS);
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
      const raw = this.storage.getItem(STORAGE_KEYS.ORDERS);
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
      this.items = parsed['items'].filter(isValidOrderProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredOrdersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
