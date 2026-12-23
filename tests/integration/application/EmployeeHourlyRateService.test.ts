import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeHourlyRateQueryService } from '../../../src/application/queries/EmployeeHourlyRateQueryService';
import { EmployeeHourlyRateService } from '../../../src/application/services/EmployeeHourlyRateService';
import {
  EMPLOYEE_HOURLY_RATE_ERROR_CODES,
  EmployeeHourlyRateDomainError,
} from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import {
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeHourlyRateService 結合テスト', () => {
  let service: EmployeeHourlyRateService;
  let queryService: EmployeeHourlyRateQueryService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    service = new EmployeeHourlyRateService(
      RepositoryRegistry.getEmployeeHourlyRateRepository(),
      RepositoryRegistry.getEmployeeRepository(),
      RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
    );
    queryService = new EmployeeHourlyRateQueryService(
      RepositoryRegistry.getEmployeeHourlyRateRepository(),
      RepositoryRegistry.getEmployeeRepository(),
    );
  });

  describe('US1: register（新規登録・中間挿入による終了日再算出・FK/複合PK重複検証）', () => {
    it('新規登録および中間開始年月挿入で直前行の終了年月日が自動再算出される', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);

      const inserted = await service.register({
        employeeId: 'EMP001',
        startMonth: '2026-07-01',
        hourlyRate: 10500,
      });
      expect(inserted).toEqual({
        employeeId: 'EMP001',
        startMonth: '2026-07-01',
        hourlyRate: 10500,
      });

      const emp1Rates = await queryService.list({ employeeId: 'EMP001' });
      expect(emp1Rates.map((r) => [r.startMonth, r.effectiveEndDate, r.hourlyRate])).toEqual([
        ['2026-04-01', '2026-06-30', 10000],
        ['2026-07-01', '2026-09-30', 10500],
        ['2026-10-01', '9999-12-31', 11000],
      ]);
    });

    it('複合PK重複・不在社員・不正入力をそれぞれのエラーコードで拒否する', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);

      await expect(
        service.register({ employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 12000 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.DUPLICATE_RATE_KEY });

      await expect(
        service.register({ employeeId: 'EMP999', startMonth: '2026-04-01', hourlyRate: 10000 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.EMPLOYEE_NOT_FOUND });

      await expect(
        service.register({ employeeId: 'EMP001', startMonth: '2026-04-15', hourlyRate: 10000 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_START_MONTH });

      await expect(
        service.register({ employeeId: 'EMP001', startMonth: '2027-01-01', hourlyRate: 0 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_HOURLY_RATE });
    });
  });

  describe('US2: update（単価更新・複合PK不変）', () => {
    it('複合主キーを維持したまま単価のみ更新できる', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);

      const updated = await service.update({
        employeeId: 'EMP001',
        startMonth: '2026-10-01',
        hourlyRate: 11500,
      });
      expect(updated).toEqual({
        employeeId: 'EMP001',
        startMonth: '2026-10-01',
        hourlyRate: 11500,
      });
    });

    it('不正単価や未登録キーへの更新を拒否する', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);

      await expect(
        service.update({ employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: -100 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_HOURLY_RATE });

      await expect(
        service.update({ employeeId: 'EMP001', startMonth: '2099-01-01', hourlyRate: 12000 }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_NOT_FOUND });
    });
  });

  describe('US3: delete（Option B2 有効期間内工数チェック付き削除＆終了日再算出）', () => {
    it('正本 Seed Data の有効期間内工数が存在する履歴は RATE_USED_BY_WORK_HOURS で拒否される', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );

      await expect(
        service.delete({ employeeId: 'EMP001', startMonth: '2026-04-01' }),
      ).rejects.toThrow(EmployeeHourlyRateDomainError);
      await expect(
        service.delete({ employeeId: 'EMP001', startMonth: '2026-04-01' }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_USED_BY_WORK_HOURS });

      await expect(
        service.delete({ employeeId: 'EMP001', startMonth: '2026-10-01' }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_USED_BY_WORK_HOURS });
    });

    it('未使用期間履歴を削除すると残存行の終了年月日が自動再算出され、同じキーを再登録できる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );

      // 未使用期間 2027-04-01 を登録 → 2026-10-01 の終了日が 2027-03-31 になる
      await service.register({
        employeeId: 'EMP001',
        startMonth: '2027-04-01',
        hourlyRate: 12000,
      });
      expect((await queryService.findByKey('EMP001', '2026-10-01'))?.effectiveEndDate).toBe(
        '2027-03-31',
      );

      // 削除 → 2026-10-01 の終了日が 9999-12-31 へ再算出される
      await service.delete({ employeeId: 'EMP001', startMonth: '2027-04-01' });
      expect(await queryService.findByKey('EMP001', '2027-04-01')).toBeNull();
      expect((await queryService.findByKey('EMP001', '2026-10-01'))?.effectiveEndDate).toBe(
        '9999-12-31',
      );

      // 削除後に同じキーを再登録可能
      const reregistered = await service.register({
        employeeId: 'EMP001',
        startMonth: '2027-04-01',
        hourlyRate: 12500,
      });
      expect(reregistered.hourlyRate).toBe(12500);
    });

    it('未登録キーの削除は RATE_NOT_FOUND エラーとなる', async () => {
      await expect(
        service.delete({ employeeId: 'EMP001', startMonth: '2099-01-01' }),
      ).rejects.toMatchObject({ code: EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_NOT_FOUND });
    });
  });
});
