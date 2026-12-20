import type { Project } from '../models';

/**
 * プロジェクト集約リポジトリインターフェース
 */
export interface ProjectRepository {
  /** 規約 PJ001〜PJ999 に従う単調増加の次期プロジェクトIDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全プロジェクトを projectId 昇順で取得する */
  findAll(): Promise<readonly Project[]>;
  /** 指定した projectId のプロジェクトを取得する（存在しない場合は null） */
  findById(projectId: string): Promise<Project | null>;
  /** プロジェクトを新規保存または上書き保存する（単一集約） */
  save(project: Project): Promise<void>;
  /** 指定した projectId のプロジェクトを削除する（採番カウンタは減算しない） */
  delete(projectId: string): Promise<void>;
}
