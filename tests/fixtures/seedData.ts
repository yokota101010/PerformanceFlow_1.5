import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MatterProps,
  MonthlyEmployeeWorkHoursProps,
  ProjectProps,
} from '../../src/domain/models';

/**
 * `.specify/memory/domain-model.md` の AI検証用テストデータ (Seed Data) 共通フィクスチャ
 * - 独立属性のみを定義する（論理従属カラムは初期投入に含めず算出検証で使用する）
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

export const SEED_EMPLOYEES: readonly EmployeeProps[] = [
  {
    employeeId: 'EMP001',
    employeeName: 'トム・デマルコ',
  },
  {
    employeeId: 'EMP002',
    employeeName: 'ロバート・マーチン',
  },
] as const;

export const SEED_EMPLOYEE_HOURLY_RATES: readonly EmployeeHourlyRateProps[] = [
  { employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000 },
  { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11000 },
  { employeeId: 'EMP002', startMonth: '2026-04-01', hourlyRate: 10000 },
  { employeeId: 'EMP002', startMonth: '2026-10-01', hourlyRate: 11000 },
] as const;

export const SEED_MONTHLY_EMPLOYEE_WORK_HOURS: readonly MonthlyEmployeeWorkHoursProps[] = [
  { contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-08-01', workHours: 160 },
  { contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-09-01', workHours: 160 },
  { contractId: 'CN002', employeeId: 'EMP001', yearMonth: '2026-10-01', workHours: 160 },
  { contractId: 'CN002', employeeId: 'EMP001', yearMonth: '2026-11-01', workHours: 160 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-10-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-11-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-12-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2027-01-01', workHours: 60 },
] as const;
