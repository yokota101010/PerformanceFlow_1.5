import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeHourlyRateQueryService } from '../../../src/application/queries/EmployeeHourlyRateQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import {
  EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES,
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeHourlyRateQueryService 結合テスト', () => {
  let queryService: EmployeeHourlyRateQueryService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    queryService = new EmployeeHourlyRateQueryService(
      RepositoryRegistry.getEmployeeHourlyRateRepository(),
      RepositoryRegistry.getEmployeeRepository(),
    );
  });

  it('初回0件状態では空配列・単一取得nullを返し、副作用を起こさない', async () => {
    expect(await queryService.list()).toEqual([]);
    expect(await queryService.findByKey('EMP001', '2026-04-01')).toBeNull();
  });

  it('正本 Seed Data を社員名結合・論理従属終了年月日期待値完全一致で一覧および単一取得できる', async () => {
    RepositoryRegistry.seedEmployees(
      SEED_EMPLOYEES,
      SEED_EMPLOYEE_HOURLY_RATES,
      SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
    );

    const list = await queryService.list();
    expect(list).toEqual([
      { ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[0]!, employeeName: 'トム・デマルコ' },
      { ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[1]!, employeeName: 'トム・デマルコ' },
      { ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[2]!, employeeName: 'ロバート・マーチン' },
      { ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[3]!, employeeName: 'ロバート・マーチン' },
    ]);

    expect(await queryService.findByKey('EMP001', '2026-04-01')).toEqual({
      ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[0]!,
      employeeName: 'トム・デマルコ',
    });
    expect(await queryService.findByKey('EMP001', '2099-01-01')).toBeNull();
  });

  it('キーワード検索・社員フィルタで絞り込んでも、終了年月日は全履歴基準で正確に算出される', async () => {
    RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);

    // 2026-04-01 のみ絞り込んでも、終了年月日が 9999-12-31 に歪まず 2026-09-30 を維持する
    const aprilOnly = await queryService.list({ keyword: '2026-04-01' });
    expect(aprilOnly).toHaveLength(2);
    expect(aprilOnly.every((item) => item.effectiveEndDate === '2026-09-30')).toBe(true);

    // 社員名・単価・社員フィルタの AND 絞り込み
    expect(await queryService.list({ keyword: 'マーチン' })).toHaveLength(2);
    expect(await queryService.list({ keyword: '11000', employeeId: 'EMP002' })).toEqual([
      { ...EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[3]!, employeeName: 'ロバート・マーチン' },
    ]);
    // 大小・全半角区別
    expect(await queryService.list({ keyword: 'emp001' })).toEqual([]);
  });

  it('参照先社員が欠落している破損データ時もフォールバック社員名で安全に返却する', async () => {
    RepositoryRegistry.seedEmployees([], SEED_EMPLOYEE_HOURLY_RATES.slice(0, 1));

    const list = await queryService.list();
    expect(list[0]?.employeeName).toBe('（未登録の社員）');
    expect((await queryService.findByKey('EMP001', '2026-04-01'))?.employeeName).toBe(
      '（未登録の社員）',
    );
  });
});
