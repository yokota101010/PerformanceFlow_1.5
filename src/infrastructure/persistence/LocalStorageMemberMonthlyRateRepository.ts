import type { MemberMonthlyRateProps } from '../../domain/models';
import type { MemberMonthlyRateRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredMemberMonthlyRatesPayload {
  readonly version: number;
  readonly items: readonly MemberMonthlyRateProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidMemberMonthlyRateProps(value: unknown): value is MemberMonthlyRateProps {
  return (
    isRecord(value) &&
    typeof value['memberId'] === 'string' &&
    typeof value['startMonth'] === 'string' &&
    typeof value['monthlyRate'] === 'number'
  );
}

/**
 * S04 における本番用 LocalStorage MemberMonthlyRate 参照専用リポジトリ
 * - data-model.md の MemberMonthlyRate.memberId 参照整合性確認を提供する
 */
export class LocalStorageMemberMonthlyRateRepository implements MemberMonthlyRateRepository {
  private readonly storage: Storage | null;
  private items: readonly MemberMonthlyRateProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByMemberId(memberId: string): Promise<boolean> {
    return this.items.some((rate) => rate.memberId === memberId);
  }

  async findByMemberId(memberId: string): Promise<readonly MemberMonthlyRateProps[]> {
    return this.items.filter((rate) => rate.memberId === memberId);
  }

  seed(rates: readonly MemberMonthlyRateProps[]): void {
    this.items = rates.map((rate) => ({ ...rate }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.MEMBER_MONTHLY_RATES);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.MEMBER_MONTHLY_RATES);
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
      const raw = this.storage.getItem(STORAGE_KEYS.MEMBER_MONTHLY_RATES);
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
      this.items = parsed['items'].filter(isValidMemberMonthlyRateProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredMemberMonthlyRatesPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.MEMBER_MONTHLY_RATES, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
