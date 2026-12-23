import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MatterProps,
  MemberMonthlyRateProps,
  MemberProps,
  MonthlyEmployeeWorkHoursProps,
  OrderDetailProps,
  OrderProps,
  PartnerProps,
  ProjectProps,
  QuarterProps,
  ResolvedEmployeeHourlyRate,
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

/**
 * 論理従属 `終了年月日`（effectiveEndDate）のアサーション検証用期待値（非永続化・正本 Seed Data 準拠）
 */
export const EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES: readonly ResolvedEmployeeHourlyRate[] = [
  { employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000, effectiveEndDate: '2026-09-30' },
  { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11000, effectiveEndDate: '9999-12-31' },
  { employeeId: 'EMP002', startMonth: '2026-04-01', hourlyRate: 10000, effectiveEndDate: '2026-09-30' },
  { employeeId: 'EMP002', startMonth: '2026-10-01', hourlyRate: 11000, effectiveEndDate: '9999-12-31' },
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

export const SEED_PARTNERS: readonly PartnerProps[] = [
  { partnerId: 'BP001', partnerName: 'Ａソフトウェア' },
  { partnerId: 'BP002', partnerName: 'Ｂエンジニアリング' },
] as const;

export const SEED_MEMBERS: readonly MemberProps[] = [
  { memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' },
  { memberId: 'MEM002', partnerId: 'BP001', memberName: '高杉晋作' },
  { memberId: 'MEM003', partnerId: 'BP002', memberName: '西郷隆盛' },
  { memberId: 'MEM004', partnerId: 'BP001', memberName: '武市半平太' },
  { memberId: 'MEM005', partnerId: 'BP001', memberName: '岡田以蔵' },
] as const;

export const SEED_ORDERS: readonly OrderProps[] = [
  { orderId: 'ORD001', contractId: 'CN001', partnerId: 'BP001', yearMonth: '2026-08-01' },
  { orderId: 'ORD002', contractId: 'CN001', partnerId: 'BP001', yearMonth: '2026-09-01' },
  { orderId: 'ORD003', contractId: 'CN002', partnerId: 'BP001', yearMonth: '2026-10-01' },
  { orderId: 'ORD004', contractId: 'CN002', partnerId: 'BP001', yearMonth: '2026-11-01' },
  { orderId: 'ORD005', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-10-01' },
  { orderId: 'ORD006', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-11-01' },
  { orderId: 'ORD007', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-12-01' },
  { orderId: 'ORD008', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2027-01-01' },
] as const;

export const SEED_MEMBER_MONTHLY_RATES: readonly MemberMonthlyRateProps[] = [
  { memberId: 'MEM001', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM001', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM002', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM002', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM003', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM003', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM004', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM004', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM005', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM005', startMonth: '2026-10-01', monthlyRate: 1050000 },
] as const;

export const SEED_ORDER_DETAILS: readonly OrderDetailProps[] = [
  { orderId: 'ORD001', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD001', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD001', memberId: 'MEM004', orderManMonths: 0.5 },
  { orderId: 'ORD001', memberId: 'MEM005', orderManMonths: 0.5 },
  { orderId: 'ORD002', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM004', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM005', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM004', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM005', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM004', orderManMonths: 0.5 },
  { orderId: 'ORD004', memberId: 'MEM005', orderManMonths: 0.5 },
  { orderId: 'ORD005', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD006', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD007', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD008', memberId: 'MEM003', orderManMonths: 0.5 },
] as const;

export const SEED_QUARTERS: readonly QuarterProps[] = [
  { quarterCode: '1Q', halfYearType: '上期', periodLabel: '`YYYY` 年4月 ～ `YYYY` 年6月' },
  { quarterCode: '2Q', halfYearType: '上期', periodLabel: '`YYYY` 年7月 ～ `YYYY` 年9月' },
  { quarterCode: '3Q', halfYearType: '下期', periodLabel: '`YYYY` 年10月 ～ `YYYY` 年12月' },
  { quarterCode: '4Q', halfYearType: '下期', periodLabel: '`YYYY+1` 年1月 ～ `YYYY+1` 年3月' },
] as const;
