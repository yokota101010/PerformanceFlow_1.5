import { Member } from '../../domain/models';
import type { MemberProps } from '../../domain/models';
import type { MemberRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredMembersPayload {
  readonly version: number;
  readonly lastSequence: number;
  readonly items: readonly MemberProps[];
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

function isValidMemberProps(value: unknown): value is MemberProps {
  return (
    isRecord(value) &&
    typeof value['memberId'] === 'string' &&
    typeof value['partnerId'] === 'string' &&
    typeof value['memberName'] === 'string'
  );
}

/**
 * 本番用 LocalStorage Member リポジトリ
 * - 単一キー `performanceflow:members` に `{ version, lastSequence, items }` をアトミック永続化する
 * - S03 時代の旧形式（`lastSequence` 未保持）からの後方互換ロードをサポートする
 * - 本番初回起動（キー未存在）は 0 件（lastSequence: 0）で開始する
 * - data-model.md の Member.memberId 単調増加採番を維持し、削除時にカウンタを減算しない
 * - LocalStorage 例外・破損 JSON / 不正スキーマ検出時はインメモリへ安全フォールバックし警告状態を保持する
 */
export class LocalStorageMemberRepository implements MemberRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, Member>();
  private lastSequence = 0;
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Member.formatMemberId(nextSequence);
  }

  async findAll(): Promise<readonly Member[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.memberId.localeCompare(b.memberId),
    );
  }

  async findById(memberId: string): Promise<Member | null> {
    return this.items.get(memberId) ?? null;
  }

  async save(member: Member): Promise<void> {
    this.items.set(member.memberId, member);
    const seq = Member.parseSequence(member.memberId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
    this.persistToStorage();
  }

  async delete(memberId: string): Promise<void> {
    this.items.delete(memberId);
    this.persistToStorage();
  }

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    for (const member of this.items.values()) {
      if (member.partnerId === partnerId) {
        return true;
      }
    }
    return false;
  }

  async findByPartnerId(partnerId: string): Promise<readonly MemberProps[]> {
    return Array.from(this.items.values())
      .filter((member) => member.partnerId === partnerId)
      .sort((a, b) => a.memberId.localeCompare(b.memberId))
      .map((member) => member.toProps());
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  getLastSequence(): number {
    return this.lastSequence;
  }

  seed(members: readonly MemberProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of members) {
      const entity = Member.create(props);
      this.items.set(entity.memberId, entity);
      const seq = Member.parseSequence(entity.memberId);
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
      this.storage.removeItem(STORAGE_KEYS.MEMBERS);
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
      return this.storage.getItem(STORAGE_KEYS.MEMBERS);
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
      raw = this.storage.getItem(STORAGE_KEYS.MEMBERS);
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
        !Array.isArray(parsed['items'])
      ) {
        this.items.clear();
        this.lastSequence = 0;
        this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
        return;
      }

      const rawLastSequence = parsed['lastSequence'];
      let maxSeq = 0;
      if (rawLastSequence !== undefined) {
        if (
          typeof rawLastSequence !== 'number' ||
          !Number.isInteger(rawLastSequence) ||
          rawLastSequence < 0
        ) {
          this.items.clear();
          this.lastSequence = 0;
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        maxSeq = rawLastSequence;
      }

      const loadedItems = new Map<string, Member>();

      for (const rawItem of parsed['items']) {
        if (!isValidMemberProps(rawItem)) {
          this.items.clear();
          this.lastSequence = 0;
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = Member.create(rawItem);
        loadedItems.set(entity.memberId, entity);
        const seq = Member.parseSequence(entity.memberId);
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

    const payload: StoredMembersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      lastSequence: this.lastSequence,
      items: Array.from(this.items.values())
        .sort((a, b) => a.memberId.localeCompare(b.memberId))
        .map((member) => member.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(payload));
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
