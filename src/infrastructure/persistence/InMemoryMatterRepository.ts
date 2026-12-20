import type { MatterProps } from '../../domain/models';
import type { MatterRepository } from '../../domain/repositories';

/**
 * S01 におけるテスト用インメモリ Matter 参照専用リポジトリ
 * - data-model.md の Matter.projectId 参照整合性確認を提供する
 */
export class InMemoryMatterRepository implements MatterRepository {
  private items: readonly MatterProps[] = [];

  async existsByProjectId(projectId: string): Promise<boolean> {
    return this.items.some((matter) => matter.projectId === projectId);
  }

  async findByProjectId(projectId: string): Promise<readonly MatterProps[]> {
    return this.items.filter((matter) => matter.projectId === projectId);
  }

  /** テスト・デバッグ用：参照対象の案件シードデータを設定する */
  seed(matters: readonly MatterProps[]): void {
    this.items = matters.map((matter) => ({ ...matter }));
  }

  /** テスト・デバッグ用：案件データを初期化する */
  clear(): void {
    this.items = [];
  }
}
