import { Project } from '../../domain/models';
import type { ProjectProps } from '../../domain/models';
import type { ProjectRepository } from '../../domain/repositories';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';
import { STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './storageKeys';

interface StoredProjectsPayload {
  readonly version: number;
  readonly lastSequence: number;
  readonly items: readonly ProjectProps[];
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

function isValidProjectProps(value: unknown): value is ProjectProps {
  return (
    isRecord(value) &&
    typeof value['projectId'] === 'string' &&
    typeof value['projectName'] === 'string'
  );
}

/**
 * 本番用 LocalStorage Project リポジトリ
 * - 単一キー `performanceflow:projects` に `{ version, lastSequence, items }` をアトミック永続化する
 * - 本番初回起動（キー未存在）は 0 件（lastSequence: 0）で開始する
 * - data-model.md の Project.projectId 単調増加採番を維持し、削除時にカウンタを減算しない
 * - LocalStorage 例外・破損 JSON 検出時はクラッシュさせずインメモリへ安全フォールバックし警告状態を保持する
 */
export class LocalStorageProjectRepository implements ProjectRepository {
  private readonly storage: Storage | null;
  private readonly items = new Map<string, Project>();
  private lastSequence = 0;
  private status: StorageStatus = INITIAL_STORAGE_STATUS;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.loadFromStorage();
  }

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Project.formatProjectId(nextSequence);
  }

  async findAll(): Promise<readonly Project[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.projectId.localeCompare(b.projectId),
    );
  }

  async findById(projectId: string): Promise<Project | null> {
    return this.items.get(projectId) ?? null;
  }

  async save(project: Project): Promise<void> {
    this.items.set(project.projectId, project);
    const seq = Project.parseSequence(project.projectId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
    this.persistToStorage();
  }

  async delete(projectId: string): Promise<void> {
    this.items.delete(projectId);
    this.persistToStorage();
  }

  getStorageStatus(): StorageStatus {
    return this.status;
  }

  getLastSequence(): number {
    return this.lastSequence;
  }

  /** デバッグ・テスト用：シードデータを投入して永続化し、カウンタを最大ID以上へ同期する */
  seed(projects: readonly ProjectProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of projects) {
      const entity = Project.create(props);
      this.items.set(entity.projectId, entity);
      const seq = Project.parseSequence(entity.projectId);
      if (seq > maxSeq) {
        maxSeq = seq;
      }
    }
    this.lastSequence = Math.max(maxSeq, lastSequence ?? 0);
    this.persistToStorage();
  }

  /** デバッグ・テスト用：保存データを初期化（0件・カウンタ0）する */
  clear(): void {
    this.items.clear();
    this.lastSequence = 0;
    if (!this.storage) {
      return;
    }
    try {
      this.storage.removeItem(STORAGE_KEYS.PROJECTS);
      this.status = INITIAL_STORAGE_STATUS;
    } catch {
      this.setFallback(STORAGE_FALLBACK_MESSAGES.WRITE_FAILED);
    }
  }

  /** Dev Portal 観測用：現在の生保存文字列を返却する */
  readRawStorage(): string | null {
    if (!this.storage) {
      return null;
    }
    try {
      return this.storage.getItem(STORAGE_KEYS.PROJECTS);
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
      raw = this.storage.getItem(STORAGE_KEYS.PROJECTS);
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

      const loadedItems = new Map<string, Project>();
      let maxSeq = parsed['lastSequence'];

      for (const rawItem of parsed['items']) {
        if (!isValidProjectProps(rawItem)) {
          this.items.clear();
          this.lastSequence = 0;
          this.setFallback(STORAGE_FALLBACK_MESSAGES.CORRUPTED_DATA);
          return;
        }
        const entity = Project.create(rawItem);
        loadedItems.set(entity.projectId, entity);
        const seq = Project.parseSequence(entity.projectId);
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

    const payload: StoredProjectsPayload = {
      version: STORAGE_SCHEMA_VERSION,
      lastSequence: this.lastSequence,
      items: Array.from(this.items.values())
        .sort((a, b) => a.projectId.localeCompare(b.projectId))
        .map((project) => project.toProps()),
    };

    try {
      this.storage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(payload));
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
