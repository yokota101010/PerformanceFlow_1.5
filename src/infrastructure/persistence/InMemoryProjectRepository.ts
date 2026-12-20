import { Project } from '../../domain/models';
import type { ProjectProps } from '../../domain/models';
import type { ProjectRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ Project リポジトリ
 * - data-model.md の Project.projectId 単調増加採番カウンタを保持し、削除時もカウンタを減算しない
 */
export class InMemoryProjectRepository implements ProjectRepository {
  private readonly items = new Map<string, Project>();
  private lastSequence = 0;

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
  }

  async delete(projectId: string): Promise<void> {
    this.items.delete(projectId);
  }

  /** テスト・デバッグ用：指定シードデータで初期化しカウンタを最大ID以上へ同期する */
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
  }

  /** テスト・デバッグ用：全件およびカウンタを初期化する */
  clear(): void {
    this.items.clear();
    this.lastSequence = 0;
  }

  /** テスト・デバッグ用：現在の内部状態を観測する */
  getLastSequence(): number {
    return this.lastSequence;
  }
}
