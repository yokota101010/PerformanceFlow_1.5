import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PROJECT_ERROR_CODES, Project, ProjectDomainError } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { STORAGE_KEYS } from '../../../src/infrastructure/persistence/storageKeys';
import { SEED_MATTERS, SEED_PROJECTS } from '../../fixtures/seedData';

function createMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('LocalStorageProjectRepository（RepositoryRegistry経由）', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMockStorage();
    RepositoryRegistry.useLocalStorage(mockStorage);
  });

  it('初回起動時（ストレージ空）は0件・カウンタ0で開始し、最初の採番はPJ001となる', async () => {
    const repo = RepositoryRegistry.getProjectRepository();

    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getProjectLastSequence()).toBe(0);
    expect(await repo.nextIdentity()).toBe('PJ001');
    expect(RepositoryRegistry.getStorageStatus()).toEqual({
      mode: 'localStorage',
      warningMessage: null,
    });
  });

  it('保存したデータと単調増加カウンタが永続化され、再初期化後も復元される', async () => {
    const repo = RepositoryRegistry.getProjectRepository();
    const p1 = Project.create({ projectId: 'PJ001', projectName: 'プロジェクトA' });
    const p2 = Project.create({ projectId: 'PJ002', projectName: 'プロジェクトB' });
    await repo.save(p2);
    await repo.save(p1);

    // 削除してもカウンタ（2）は減算されない
    await repo.delete('PJ002');

    // リポジトリを再生成して再読み込み（ブラウザリロード相当）をシミュレート
    RepositoryRegistry.useLocalStorage(mockStorage);
    const reloadedRepo = RepositoryRegistry.getProjectRepository();

    const list = await reloadedRepo.findAll();
    expect(list.map((item) => item.toProps())).toEqual([
      { projectId: 'PJ001', projectName: 'プロジェクトA' },
    ]);
    expect(RepositoryRegistry.getProjectLastSequence()).toBe(2);
    expect(await reloadedRepo.nextIdentity()).toBe('PJ003');
  });

  it('正本シードデータ投入時は最大ID以上へカウンタが同期され、案件参照整合データも復元される', async () => {
    RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);

    RepositoryRegistry.useLocalStorage(mockStorage);
    const projectRepo = RepositoryRegistry.getProjectRepository();
    const matterRepo = RepositoryRegistry.getMatterRepository();

    expect((await projectRepo.findAll()).map((p) => p.toProps())).toEqual(SEED_PROJECTS);
    expect(await projectRepo.nextIdentity()).toBe('PJ002');
    expect(await matterRepo.existsByProjectId('PJ001')).toBe(true);
    expect(await matterRepo.existsByProjectId('PJ002')).toBe(false);
    expect(await matterRepo.findByProjectId('PJ001')).toHaveLength(2);
  });

  it('採番上限（PJ999）超過時に PROJECT_ID_EXHAUSTED エラーを送出する', async () => {
    RepositoryRegistry.seed(
      [{ projectId: 'PJ999', projectName: '上限テストプロジェクト' }],
      [],
      999,
    );
    const repo = RepositoryRegistry.getProjectRepository();

    await expect(repo.nextIdentity()).rejects.toThrow(ProjectDomainError);
    await expect(repo.nextIdentity()).rejects.toMatchObject({
      code: PROJECT_ERROR_CODES.PROJECT_ID_EXHAUSTED,
    });
  });

  it('破損したJSONが保存されていた場合、クラッシュせず空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(STORAGE_KEYS.PROJECTS, '{broken-json');
    RepositoryRegistry.useLocalStorage(mockStorage);

    const repo = RepositoryRegistry.getProjectRepository();
    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getStorageStatus().mode).toBe('inMemoryFallback');
    expect(RepositoryRegistry.getStorageStatus().warningMessage).not.toBeNull();
  });

  it('不正なスキーマのJSONが保存されていた場合も空状態＋フォールバック警告となる', async () => {
    mockStorage.setItem(
      STORAGE_KEYS.PROJECTS,
      JSON.stringify({ version: 99, lastSequence: 0, items: [] }),
    );
    RepositoryRegistry.useLocalStorage(mockStorage);

    const repo = RepositoryRegistry.getProjectRepository();
    expect(await repo.findAll()).toEqual([]);
    expect(RepositoryRegistry.getStorageStatus().mode).toBe('inMemoryFallback');
  });

  it('LocalStorage の読み書き例外発生時はインメモリ保持へフォールバックし警告状態を設定する', async () => {
    const failingStorage: Storage = {
      ...createMockStorage(),
      getItem: vi.fn(() => {
        throw new Error('SecurityError');
      }),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError');
      }),
      removeItem: vi.fn(() => {
        throw new Error('SecurityError');
      }),
    };

    RepositoryRegistry.useLocalStorage(failingStorage);
    const repo = RepositoryRegistry.getProjectRepository();

    expect(RepositoryRegistry.getStorageStatus().mode).toBe('inMemoryFallback');

    const created = Project.create({ projectId: 'PJ001', projectName: 'フォールバック確認' });
    await repo.save(created);
    expect((await repo.findById('PJ001'))?.projectName).toBe('フォールバック確認');
    expect(RepositoryRegistry.getStorageStatus().mode).toBe('inMemoryFallback');
  });

  it('clearAll と inspectLocalStorage で保存状態の観測・リセットができ、破損した Matter データも安全に空状態化する', async () => {
    RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
    const snapshotBefore = RepositoryRegistry.inspectLocalStorage();
    expect(snapshotBefore.projectsRaw).toContain('PJ001');
    expect(snapshotBefore.mattersRaw).toContain('AK001');

    RepositoryRegistry.clearAll();
    expect(await RepositoryRegistry.getProjectRepository().findAll()).toEqual([]);
    expect(RepositoryRegistry.getProjectLastSequence()).toBe(0);
    expect(await RepositoryRegistry.getMatterRepository().existsByProjectId('PJ001')).toBe(false);
    expect(RepositoryRegistry.inspectLocalStorage()).toMatchObject({
      projectsRaw: null,
      mattersRaw: null,
    });

    // 破損した Matter JSON でもクラッシュせず空として扱う
    mockStorage.setItem(STORAGE_KEYS.MATTERS, '{invalid-json');
    RepositoryRegistry.useLocalStorage(mockStorage);
    expect(await RepositoryRegistry.getMatterRepository().findByProjectId('PJ001')).toEqual([]);
  });
});
