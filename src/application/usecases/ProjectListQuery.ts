import type { ProjectProps } from '../../domain/models';

export interface SearchProjectsCriteria {
  readonly keyword?: string;
}

/**
 * S01 プロジェクト一覧・検索 読み込み系クエリ抽象インターフェース（副作用なし）
 */
export interface ProjectListQuery {
  list(criteria?: SearchProjectsCriteria): Promise<readonly ProjectProps[]>;
  findById(projectId: string): Promise<ProjectProps | null>;
}
