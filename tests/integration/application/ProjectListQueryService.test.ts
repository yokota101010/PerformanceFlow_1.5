import { beforeEach, describe, expect, it } from 'vitest';
import { ProjectListQueryService } from '../../../src/application/queries/ProjectListQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_PROJECTS } from '../../fixtures/seedData';

describe('ProjectListQueryService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  it('初期状態（0件）では空配列を返し、findById は null を返す', async () => {
    const query = new ProjectListQueryService(RepositoryRegistry.getProjectRepository());

    expect(await query.list()).toEqual([]);
    expect(await query.findById('PJ001')).toBeNull();
  });

  it('プロジェクトID昇順で全件取得でき、単一取得もできる', async () => {
    RepositoryRegistry.seed([
      { projectId: 'PJ003', projectName: 'サードプロジェクト' },
      ...SEED_PROJECTS,
      { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' },
    ]);
    const query = new ProjectListQueryService(RepositoryRegistry.getProjectRepository());

    const all = await query.list();
    expect(all.map((p) => p.projectId)).toEqual(['PJ001', 'PJ002', 'PJ003']);

    const found = await query.findById('PJ001');
    expect(found).toEqual(SEED_PROJECTS[0]);
  });

  it('キーワードによるプロジェクトID・プロジェクト名の部分一致検索と空欄復帰ができる（副作用なし）', async () => {
    RepositoryRegistry.seed([
      ...SEED_PROJECTS,
      { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' },
    ]);
    const repo = RepositoryRegistry.getProjectRepository();
    const query = new ProjectListQueryService(repo);
    const seqBefore = RepositoryRegistry.getProjectLastSequence();

    const byName = await query.list({ keyword: ' データ分析 ' });
    expect(byName).toEqual([
      { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' },
    ]);

    const byId = await query.list({ keyword: 'PJ002' });
    expect(byId.map((p) => p.projectId)).toEqual(['PJ002']);

    const caseMismatch = await query.list({ keyword: 'pj002' });
    expect(caseMismatch).toEqual([]);

    const noHit = await query.list({ keyword: '該当なしキーワード' });
    expect(noHit).toEqual([]);

    const reset = await query.list({ keyword: '' });
    expect(reset).toHaveLength(2);

    // 副作用がないこと（件数・カウンタ不変）
    expect(await repo.findAll()).toHaveLength(2);
    expect(RepositoryRegistry.getProjectLastSequence()).toBe(seqBefore);
  });
});
