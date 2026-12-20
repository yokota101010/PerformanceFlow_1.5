import type { MatterProps, ProjectProps } from '../../src/domain/models';

/**
 * `.specify/memory/domain-model.md` の AI検証用テストデータ (Seed Data) 共通フィクスチャ
 * - 独立属性のみを定義（Project / Matter には論理従属・物理従属属性なし）
 */
export const SEED_PROJECTS: readonly ProjectProps[] = [
  {
    projectId: 'PJ001',
    projectName: '次世代基幹システム刷新プロジェクト',
  },
] as const;

export const SEED_MATTERS: readonly MatterProps[] = [
  {
    projectId: 'PJ001',
    matterId: 'AK001',
    matterName: 'クラウド基盤構築・データ移行',
    startDate: '2026-08-15',
    endDate: '2026-11-15',
  },
  {
    projectId: 'PJ001',
    matterId: 'AK002',
    matterName: '会計連携モジュール開発',
    startDate: '2026-10-13',
    endDate: '2027-01-31',
  },
] as const;
