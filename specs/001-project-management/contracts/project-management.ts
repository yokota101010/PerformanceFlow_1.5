/**
 * S01 (001-project-management): インターフェース契約仕様
 *
 * 本ファイルは実装前の設計契約（Contracts）であり、
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

export interface ProjectProps {
  readonly projectId: string;
  readonly projectName: string;
}

/**
 * 実装時の具象エンティティ `Project`（`implements ProjectProps`）が満たす振る舞い契約
 */
export interface ProjectEntityContract extends ProjectProps {
  withProjectName(newName: string): ProjectEntityContract;
  matchesKeyword(keyword: string): boolean;
}

export interface MatterProps {
  readonly projectId: string;
  readonly matterId: string;
  readonly matterName: string;
  readonly startDate: string;
  readonly endDate: string;
}

export const PROJECT_ERROR_CODES = {
  INVALID_PROJECT_ID: 'INVALID_PROJECT_ID',
  INVALID_PROJECT_NAME: 'INVALID_PROJECT_NAME',
  DUPLICATE_PROJECT_NAME: 'DUPLICATE_PROJECT_NAME',
  PROJECT_NOT_FOUND: 'PROJECT_NOT_FOUND',
  PROJECT_HAS_RELATED_MATTERS: 'PROJECT_HAS_RELATED_MATTERS',
  PROJECT_ID_EXHAUSTED: 'PROJECT_ID_EXHAUSTED',
} as const;

export type ProjectErrorCode =
  (typeof PROJECT_ERROR_CODES)[keyof typeof PROJECT_ERROR_CODES];

export interface ProjectDomainErrorContract extends Error {
  readonly code: ProjectErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

export interface ProjectRepository {
  /** 規約 PJ001〜PJ999 に従う単調増加の次期プロジェクトIDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全プロジェクトを projectId 昇順で取得する（実装時は具象 Project クラスを返却） */
  findAll(): Promise<readonly ProjectEntityContract[]>;
  /** 指定した projectId のプロジェクトを取得する（存在しない場合は null） */
  findById(projectId: string): Promise<ProjectEntityContract | null>;
  /** プロジェクトを新規保存または上書き保存する（単一集約） */
  save(project: ProjectEntityContract): Promise<void>;
  /** 指定した projectId のプロジェクトを削除する（採番カウンタは減算しない） */
  delete(projectId: string): Promise<void>;
}

/**
 * S01 における参照専用 Matter リポジトリ契約（書き込みメソッドは持たない）
 */
export interface MatterRepository {
  /** 指定した projectId に紐づく案件が1件以上存在するかを判定する */
  existsByProjectId(projectId: string): Promise<boolean>;
  /** 指定した projectId に紐づく案件一覧を取得する（参照専用） */
  findByProjectId(projectId: string): Promise<readonly MatterProps[]>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

export interface RegisterProjectCommand {
  readonly projectName: string;
}

export interface UpdateProjectCommand {
  readonly projectId: string;
  readonly projectName: string;
}

export interface DeleteProjectCommand {
  readonly projectId: string;
}

export interface SearchProjectsCriteria {
  readonly keyword?: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface ProjectManagementUseCase {
  register(command: RegisterProjectCommand): Promise<ProjectProps>;
  update(command: UpdateProjectCommand): Promise<ProjectProps>;
  delete(command: DeleteProjectCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface ProjectListQuery {
  list(criteria?: SearchProjectsCriteria): Promise<readonly ProjectProps[]>;
  findById(projectId: string): Promise<ProjectProps | null>;
}

// ============================================================================
// 4. Infrastructure Persistence Fallback Observation Contract
// ============================================================================

export interface StorageStatus {
  readonly mode: 'localStorage' | 'inMemoryFallback';
  readonly warningMessage: string | null;
}
