import type { MemberProps } from '../../domain/models';
import type { MemberRepository } from '../../domain/repositories';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredMembersPayload {
  readonly version: number;
  readonly items: readonly MemberProps[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidMemberProps(value: unknown): value is MemberProps {
  return (
    isRecord(value) &&
    typeof value['memberId'] === 'string' &&
    typeof value['partnerId'] === 'string' &&
    typeof value['memberName'] === 'string'
  );
}

/**
 * S03 における本番用 LocalStorage Member 参照専用リポジトリ
 * - data-model.md の Member.partnerId 参照整合性確認を提供する
 */
export class LocalStorageMemberRepository implements MemberRepository {
  private readonly storage: Storage | null;
  private items: readonly MemberProps[] = [];

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    return this.items.some((member) => member.partnerId === partnerId);
  }

  async findByPartnerId(partnerId: string): Promise<readonly MemberProps[]> {
    return this.items.filter((member) => member.partnerId === partnerId);
  }

  seed(members: readonly MemberProps[]): void {
    this.items = members.map((member) => ({ ...member }));
    this.persistToStorage();
  }

  clear(): void {
    this.items = [];
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.MEMBERS);
    } catch {
      // インメモリ保持へフォールバック済みのため処理継続
    }
  }

  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.MEMBERS);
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
      const raw = this.storage.getItem(STORAGE_KEYS.MEMBERS);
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
      this.items = parsed['items'].filter(isValidMemberProps);
    } catch {
      this.items = [];
    }
  }

  private persistToStorage(): void {
    if (!this.storage) {
      return;
    }
    const payload: StoredMembersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      items: this.items,
    };
    try {
      this.storage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(payload));
    } catch {
      // ストレージ例外時はインメモリ保持で継続
    }
  }
}
