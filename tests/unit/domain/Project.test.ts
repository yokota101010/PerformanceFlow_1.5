import { describe, expect, it } from 'vitest';
import {
  PROJECT_CONSTRAINTS,
  PROJECT_ERROR_CODES,
  Project,
  ProjectDomainError,
} from '../../../src/domain/models';
import { SEED_PROJECTS } from '../../fixtures/seedData';

describe('Project ドメインモデル', () => {
  describe('US1: 生成・単項目検証・一意検証・検索判定', () => {
    it('有効なプロジェクトIDとプロジェクト名で生成でき、前後空白がトリミングされる', () => {
      const project = Project.create({
        projectId: 'PJ001',
        projectName: '　 次世代基幹システム刷新プロジェクト 　',
      });

      expect(project.projectId).toBe('PJ001');
      expect(project.projectName).toBe('次世代基幹システム刷新プロジェクト');
      expect(project.toProps()).toEqual({
        projectId: 'PJ001',
        projectName: '次世代基幹システム刷新プロジェクト',
      });
    });

    it('プロジェクトIDの境界値（PJ001・PJ999）を受理し、不正形式を拒否する', () => {
      expect(Project.create({ projectId: 'PJ001', projectName: 'A' }).projectId).toBe('PJ001');
      expect(Project.create({ projectId: 'PJ999', projectName: 'A' }).projectId).toBe('PJ999');

      for (const invalidId of ['PJ000', 'PJ1000', 'PJ01', 'AK001', 'pj001', '']) {
        expect(() => Project.create({ projectId: invalidId, projectName: '有効名' })).toThrow(
          ProjectDomainError,
        );
        try {
          Project.create({ projectId: invalidId, projectName: '有効名' });
        } catch (error) {
          expect((error as ProjectDomainError).code).toBe(PROJECT_ERROR_CODES.INVALID_PROJECT_ID);
        }
      }
    });

    it('プロジェクト名の文字数境界（1文字・255文字は有効、0文字・空白のみ・256文字はエラー）を検証する', () => {
      const minName = 'あ';
      const maxName = 'あ'.repeat(PROJECT_CONSTRAINTS.NAME_MAX_LENGTH);
      const overName = 'あ'.repeat(PROJECT_CONSTRAINTS.NAME_MAX_LENGTH + 1);

      expect(Project.create({ projectId: 'PJ001', projectName: minName }).projectName).toBe(
        minName,
      );
      expect(Project.create({ projectId: 'PJ002', projectName: maxName }).projectName).toBe(
        maxName,
      );

      for (const invalidName of ['', '   ', '　　', overName]) {
        try {
          Project.create({ projectId: 'PJ003', projectName: invalidName });
          expect.unreachable('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(ProjectDomainError);
          expect((error as ProjectDomainError).code).toBe(PROJECT_ERROR_CODES.INVALID_PROJECT_NAME);
        }
      }
    });

    it('formatProjectId と parseSequence で連番変換および上限超過エラーを検証する', () => {
      expect(Project.formatProjectId(1)).toBe('PJ001');
      expect(Project.formatProjectId(999)).toBe('PJ999');
      expect(Project.parseSequence('PJ042')).toBe(42);

      expect(() => Project.formatProjectId(0)).toThrow(ProjectDomainError);
      expect(() => Project.formatProjectId(1.5)).toThrow(ProjectDomainError);
      try {
        Project.formatProjectId(1000);
        expect.unreachable('上限エラーが送出されるべき');
      } catch (error) {
        expect((error as ProjectDomainError).code).toBe(PROJECT_ERROR_CODES.PROJECT_ID_EXHAUSTED);
      }
    });

    it('UQ1: トリミング後の完全一致で重複を拒否し、英字大小・全半角の違いは別名称として許可する', () => {
      const existing = [
        ...SEED_PROJECTS,
        { projectId: 'PJ002', projectName: 'ABC基盤プロジェクト' },
      ];

      expect(() =>
        Project.validateUniqueName('  次世代基幹システム刷新プロジェクト  ', existing),
      ).toThrow(ProjectDomainError);

      // 大小・全半角違いは重複とみなさない
      expect(() => Project.validateUniqueName('abc基盤プロジェクト', existing)).not.toThrow();
      expect(() => Project.validateUniqueName('ＡＢＣ基盤プロジェクト', existing)).not.toThrow();
    });

    it('matchesKeyword で前後空白トリム後のID・名称部分一致（大小区別）を判定する', () => {
      const project = Project.create({
        projectId: 'PJ002',
        projectName: '全社データ分析基盤構築プロジェクト',
      });

      expect(project.matchesKeyword('')).toBe(true);
      expect(project.matchesKeyword('   ')).toBe(true);
      expect(project.matchesKeyword(' データ分析 ')).toBe(true);
      expect(project.matchesKeyword('PJ002')).toBe(true);
      expect(project.matchesKeyword('pj002')).toBe(false);
      expect(project.matchesKeyword('存在しない語句')).toBe(false);
    });
  });

  describe('US2: withProjectName・更新時一意検証（自身除外）', () => {
    it('プロジェクトIDを不変のまま新しいプロジェクト名の別インスタンスを生成する', () => {
      const original = Project.create(SEED_PROJECTS[0]!);
      const updated = original.withProjectName('  次世代基幹システム刷新プロジェクト（第2期）  ');

      expect(updated).not.toBe(original);
      expect(updated.projectId).toBe('PJ001');
      expect(updated.projectName).toBe('次世代基幹システム刷新プロジェクト（第2期）');
      expect(original.projectName).toBe('次世代基幹システム刷新プロジェクト');
    });

    it('更新時の一意検証では自分自身の名称を重複とみなさず、他プロジェクトとの重複のみ拒否する', () => {
      const existing = [
        ...SEED_PROJECTS,
        { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' },
      ];

      expect(() =>
        Project.validateUniqueName('次世代基幹システム刷新プロジェクト', existing, 'PJ001'),
      ).not.toThrow();

      expect(() =>
        Project.validateUniqueName('全社データ分析基盤構築プロジェクト', existing, 'PJ001'),
      ).toThrow(ProjectDomainError);
    });
  });

  describe('US3: validateDeletable（参照整合性検証）', () => {
    it('紐づく案件が0件の場合は削除を許可し、1件以上の場合は PROJECT_HAS_RELATED_MATTERS を送出する', () => {
      expect(() => Project.validateDeletable(false, 'PJ002')).not.toThrow();

      try {
        Project.validateDeletable(true, 'PJ001');
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(ProjectDomainError);
        expect((error as ProjectDomainError).code).toBe(
          PROJECT_ERROR_CODES.PROJECT_HAS_RELATED_MATTERS,
        );
      }
    });
  });
});
