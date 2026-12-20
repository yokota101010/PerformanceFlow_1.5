import type { MatterProps, ProjectProps } from '../../domain/models';
import type { MatterRepository, ProjectRepository } from '../../domain/repositories';
import { InMemoryMatterRepository } from './InMemoryMatterRepository';
import { InMemoryProjectRepository } from './InMemoryProjectRepository';
import { LocalStorageMatterRepository } from './LocalStorageMatterRepository';
import { LocalStorageProjectRepository } from './LocalStorageProjectRepository';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';

type PersistenceBackend = 'localStorage' | 'inMemory';

export interface LocalStorageSnapshot {
  readonly projectsRaw: string | null;
  readonly mattersRaw: string | null;
}

/**
 * リポジトリ具象実装の唯一の生成・切替・取得窓口（憲法 3.2 節）
 * - 本クラス以外でのリポジトリ具象クラスの直接 `new` を禁止する
 */
export class RepositoryRegistry {
  private static backend: PersistenceBackend = 'localStorage';
  private static projectRepository:
    | LocalStorageProjectRepository
    | InMemoryProjectRepository
    | null = null;
  private static matterRepository:
    | LocalStorageMatterRepository
    | InMemoryMatterRepository
    | null = null;

  static getProjectRepository(): ProjectRepository {
    if (!RepositoryRegistry.projectRepository) {
      RepositoryRegistry.projectRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageProjectRepository()
          : new InMemoryProjectRepository();
    }
    return RepositoryRegistry.projectRepository;
  }

  static getMatterRepository(): MatterRepository {
    if (!RepositoryRegistry.matterRepository) {
      RepositoryRegistry.matterRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageMatterRepository()
          : new InMemoryMatterRepository();
    }
    return RepositoryRegistry.matterRepository;
  }

  /** テスト用：インメモリ実装へ切り替える */
  static useInMemory(): void {
    RepositoryRegistry.backend = 'inMemory';
    RepositoryRegistry.projectRepository = new InMemoryProjectRepository();
    RepositoryRegistry.matterRepository = new InMemoryMatterRepository();
  }

  /** 本番・結合テスト用：LocalStorage 実装へ切り替える（テスト時はモック Storage 注入可） */
  static useLocalStorage(storage?: Storage | null): void {
    RepositoryRegistry.backend = 'localStorage';
    RepositoryRegistry.projectRepository = new LocalStorageProjectRepository(storage);
    RepositoryRegistry.matterRepository = new LocalStorageMatterRepository(storage);
  }

  /** テスト・デバッグ用：現在のリポジトリにシードデータを投入する */
  static seed(
    projects: readonly ProjectProps[],
    matters: readonly MatterProps[] = [],
    lastSequence?: number,
  ): void {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.projectRepository?.seed(projects, lastSequence);
    RepositoryRegistry.matterRepository?.seed(matters);
  }

  /** テスト・デバッグ用：現在のリポジトリを 0 件・カウンタ 0 へ初期化する */
  static clearAll(): void {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.projectRepository?.clear();
    RepositoryRegistry.matterRepository?.clear();
  }

  /** UI 通知用：現在のストレージ状態（通常 / インメモリフォールバック警告）を取得する */
  static getStorageStatus(): StorageStatus {
    RepositoryRegistry.getProjectRepository();
    if (RepositoryRegistry.projectRepository instanceof LocalStorageProjectRepository) {
      return RepositoryRegistry.projectRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** テスト・Dev Portal 観測用：現在の採番カウンタ値を取得する */
  static getProjectLastSequence(): number {
    RepositoryRegistry.getProjectRepository();
    return RepositoryRegistry.projectRepository?.getLastSequence() ?? 0;
  }

  /** Dev Portal 観測用：LocalStorage の生保存内容を取得する */
  static inspectLocalStorage(): LocalStorageSnapshot {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    const projectsRaw =
      RepositoryRegistry.projectRepository instanceof LocalStorageProjectRepository
        ? RepositoryRegistry.projectRepository.readRawStorage()
        : null;
    const mattersRaw =
      RepositoryRegistry.matterRepository instanceof LocalStorageMatterRepository
        ? RepositoryRegistry.matterRepository.readRawStorage()
        : null;
    return { projectsRaw, mattersRaw };
  }
}
