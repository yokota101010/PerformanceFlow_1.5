import { Partner } from '../../domain/models';
import type { PartnerProps } from '../../domain/models';
import type { PartnerRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredPartnersPayload {
  readonly version: number;
  readonly lastSequence: number;
  readonly items: readonly PartnerProps[];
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

function isValidPartnerProps(value: unknown): value is PartnerProps {
  return (
    isRecord(value) &&
    typeof value['partnerId'] === 'string' &&
    typeof value['partnerName'] === 'string'
  );
}

/**
 * 本番用 LocalStorage Partner リポジトリ
 * - 単一キー `performanceflow:partners` に `{ version, lastSequence, items }` をアトミック永続化する
 * - 本番初回起動（キー未存在）は 0 件（lastSequence: 0）で開始する
 * - data-model.md の Partner.partnerId 単調増加採番を維持し、削除時にカウンタを減算しない
 * - LocalStorage 例外・破損 JSON / 不正スキーマ検出時はインメモリへ安全フォールバックし警告状態を保持する
 */
export class LocalStoragePartnerRepository implements PartnerRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, Partner>();
  private lastSequence = 0;
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Partner.formatPartnerId(nextSequence);
  }

  async findAll(): Promise<readonly Partner[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.partnerId.localeCompare(b.partnerId),
    );
  }

  async findById(partnerId: string): Promise<Partner | null> {
    return this.items.get(partnerId) ?? null;
  }

  async save(partner: Partner): Promise<void> {
    this.items.set(partner.partnerId, partner);
    const seq = Partner.parseSequence(partner.partnerId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
    this.persistToStorage();
  }

  async delete(partnerId: string): Promise<void> {
    this.items.delete(partnerId);
    this.persistToStorage();
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  getLastSequence(): number {
    return this.lastSequence;
  }

  seed(partners: readonly PartnerProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of partners) {
      const entity = Partner.create(props);
      this.items.set(entity.partnerId, entity);
      const seq = Partner.parseSequence(entity.partnerId);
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
      this.storage.removeItem(STORAGE_KEYS.PARTNERS);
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
      return this.storage.getItem(STORAGE_KEYS.PARTNERS);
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
      raw = this.storage.getItem(STORAGE_KEYS.PARTNERS);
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

      const loadedItems = new Map<string, Partner>();
      let maxSeq = parsed['lastSequence'];

      for (const rawItem of parsed['items']) {
        if (!isValidPartnerProps(rawItem)) {
          this.items.clear();
          this.lastSequence = 0;
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = Partner.create(rawItem);
        loadedItems.set(entity.partnerId, entity);
        const seq = Partner.parseSequence(entity.partnerId);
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

    const payload: StoredPartnersPayload = {
      version: STORAGE_SCHEMA_VERSION,
      lastSequence: this.lastSequence,
      items: Array.from(this.items.values())
        .sort((a, b) => a.partnerId.localeCompare(b.partnerId))
        .map((partner) => partner.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.PARTNERS, JSON.stringify(payload));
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
