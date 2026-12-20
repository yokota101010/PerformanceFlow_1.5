import { beforeEach, describe, expect, it } from 'vitest';
import { ProjectManagementService } from '../../../src/application/services/ProjectManagementService';
import { PROJECT_ERROR_CODES, ProjectDomainError } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_MATTERS, SEED_PROJECTS } from '../../fixtures/seedData';

describe('ProjectManagementService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  function createService(): ProjectManagementService {
    return new ProjectManagementService(
      RepositoryRegistry.getProjectRepository(),
      RepositoryRegistry.getMatterRepository(),
    );
  }

  describe('US1: register（新規登録）', () => {
    it('0件の状態から新規登録すると PJ001 が自動採番される', async () => {
      const service = createService();

      const created = await service.register({ projectName: '初回プロジェクト' });
      expect(created).toEqual({
        projectId: 'PJ001',
        projectName: '初回プロジェクト',
      });
    });

    it('正本 Seed Data 投入状態で新規登録すると PJ002 が自動採番され永続化される', async () => {
      RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
      const service = createService();

      const created = await service.register({
        projectName: '  全社データ分析基盤構築プロジェクト  ',
      });
      expect(created).toEqual({
        projectId: 'PJ002',
        projectName: '全社データ分析基盤構築プロジェクト',
      });

      const all = await RepositoryRegistry.getProjectRepository().findAll();
      expect(all.map((p) => p.toProps())).toEqual([
        SEED_PROJECTS[0],
        { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' },
      ]);
    });

    it('既存プロジェクト名と重複する場合は DUPLICATE_PROJECT_NAME エラーとなり登録されない', async () => {
      RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
      const service = createService();

      await expect(
        service.register({ projectName: '次世代基幹システム刷新プロジェクト' }),
      ).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.DUPLICATE_PROJECT_NAME,
      });

      expect(await RepositoryRegistry.getProjectRepository().findAll()).toHaveLength(1);
    });

    it('空文字・空白のみ・256文字以上は INVALID_PROJECT_NAME エラーとなる', async () => {
      const service = createService();

      await expect(service.register({ projectName: '   ' })).rejects.toBeInstanceOf(
        ProjectDomainError,
      );
      await expect(service.register({ projectName: 'a'.repeat(256) })).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.INVALID_PROJECT_NAME,
      });
    });

    it('採番上限（PJ999）超過時は PROJECT_ID_EXHAUSTED エラーとなる', async () => {
      RepositoryRegistry.seed(
        [{ projectId: 'PJ999', projectName: '上限プロジェクト' }],
        [],
        999,
      );
      const service = createService();

      await expect(service.register({ projectName: '超過プロジェクト' })).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.PROJECT_ID_EXHAUSTED,
      });
    });
  });

  describe('US2: update（名称更新）', () => {
    it('既存プロジェクトの名称のみを更新でき、IDは不変のまま保持される', async () => {
      RepositoryRegistry.seed(
        [...SEED_PROJECTS, { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' }],
        SEED_MATTERS,
      );
      const service = createService();

      const updated = await service.update({
        projectId: 'PJ001',
        projectName: '次世代基幹システム刷新プロジェクト（第2期）',
      });

      expect(updated).toEqual({
        projectId: 'PJ001',
        projectName: '次世代基幹システム刷新プロジェクト（第2期）',
      });
      expect((await RepositoryRegistry.getProjectRepository().findById('PJ001'))?.projectName).toBe(
        '次世代基幹システム刷新プロジェクト（第2期）',
      );
    });

    it('他プロジェクトと重複する名称への変更は拒否し、自分自身の現行名称は許容する', async () => {
      RepositoryRegistry.seed(
        [...SEED_PROJECTS, { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' }],
        SEED_MATTERS,
      );
      const service = createService();

      await expect(
        service.update({
          projectId: 'PJ001',
          projectName: '全社データ分析基盤構築プロジェクト',
        }),
      ).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.DUPLICATE_PROJECT_NAME,
      });

      const sameNameResult = await service.update({
        projectId: 'PJ001',
        projectName: '次世代基幹システム刷新プロジェクト',
      });
      expect(sameNameResult.projectName).toBe('次世代基幹システム刷新プロジェクト');
    });

    it('存在しないプロジェクトIDの更新は PROJECT_NOT_FOUND エラーとなる', async () => {
      const service = createService();

      await expect(
        service.update({ projectId: 'PJ999', projectName: '存在しない対象' }),
      ).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.PROJECT_NOT_FOUND,
      });
    });
  });

  describe('US3: delete（参照整合性チェック付き削除）', () => {
    it('正本 Seed Data の PJ001 は配下案件（AK001・AK002）が存在するため削除拒否される', async () => {
      RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
      const service = createService();

      await expect(service.delete({ projectId: 'PJ001' })).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.PROJECT_HAS_RELATED_MATTERS,
      });
      expect(await RepositoryRegistry.getProjectRepository().findById('PJ001')).not.toBeNull();
    });

    it('案件が0件の PJ002 は削除でき、削除後の次の新規登録は PJ003（単調増加）となる', async () => {
      RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
      const service = createService();

      const created2 = await service.register({ projectName: '削除テスト用プロジェクト' });
      expect(created2.projectId).toBe('PJ002');

      await service.delete({ projectId: 'PJ002' });
      expect(await RepositoryRegistry.getProjectRepository().findById('PJ002')).toBeNull();

      // 単調増加採番（PJ002 を再利用せず PJ003 を採番）
      const created3 = await service.register({ projectName: '削除後の次プロジェクト' });
      expect(created3.projectId).toBe('PJ003');
    });

    it('存在しないプロジェクトIDの削除は PROJECT_NOT_FOUND エラーとなる', async () => {
      const service = createService();

      await expect(service.delete({ projectId: 'PJ999' })).rejects.toMatchObject({
        code: PROJECT_ERROR_CODES.PROJECT_NOT_FOUND,
      });
    });
  });
});
