import { describe, expect, it } from 'vitest';
import {
  EMPLOYEE_HOURLY_RATE_ERROR_CODES,
  EmployeeHourlyRate,
  EmployeeHourlyRateDomainError,
} from '../../../src/domain/models';
import {
  EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeHourlyRate ドメインモデル', () => {
  describe('US1: 生成・定義域・FK/重複検証・論理従属終了年月日算出・検索照合', () => {
    it('有効な社員ID・開始年月（YYYY-MM-01）・正の整数単価で不変インスタンスを生成できる', () => {
      const rate = EmployeeHourlyRate.create({
        employeeId: ' EMP001 ',
        startMonth: ' 2026-04-01 ',
        hourlyRate: 10000,
      });
      expect(rate.toProps()).toEqual({
        employeeId: 'EMP001',
        startMonth: '2026-04-01',
        hourlyRate: 10000,
      });

      const minRate = EmployeeHourlyRate.create({
        employeeId: 'EMP999',
        startMonth: '0001-01-01',
        hourlyRate: 1,
      });
      expect(minRate.hourlyRate).toBe(1);
    });

    it.each(['EMP000', 'EMP1000', 'EMP01', 'PJ001', 'emp001', ''])(
      '不正な社員ID "%s" を INVALID_EMPLOYEE_ID で拒否する',
      (invalidId) => {
        try {
          EmployeeHourlyRate.create({
            employeeId: invalidId,
            startMonth: '2026-04-01',
            hourlyRate: 10000,
          });
          expect.fail('例外が必要');
        } catch (error) {
          expect(error).toBeInstanceOf(EmployeeHourlyRateDomainError);
          expect((error as EmployeeHourlyRateDomainError).code).toBe(
            EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_EMPLOYEE_ID,
          );
        }
      },
    );

    it.each([
      '2026-04-02',
      '2026-04-15',
      '2026-00-01',
      '2026-13-01',
      '0000-01-01',
      '2026-4-01',
      '2026/04/01',
      '2026-04',
      '',
    ])('不正な開始年月 "%s" を INVALID_START_MONTH で拒否する', (invalidMonth) => {
      try {
        EmployeeHourlyRate.create({
          employeeId: 'EMP001',
          startMonth: invalidMonth,
          hourlyRate: 10000,
        });
        expect.fail('例外が必要');
      } catch (error) {
        expect(error).toBeInstanceOf(EmployeeHourlyRateDomainError);
        expect((error as EmployeeHourlyRateDomainError).code).toBe(
          EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_START_MONTH,
        );
      }
    });

    it.each([0, -1, -10000, 10000.5, Number.NaN, Number.POSITIVE_INFINITY])(
      '不正な単価 %s を INVALID_HOURLY_RATE で拒否する',
      (invalidRate) => {
        try {
          EmployeeHourlyRate.create({
            employeeId: 'EMP001',
            startMonth: '2026-04-01',
            hourlyRate: invalidRate,
          });
          expect.fail('例外が必要');
        } catch (error) {
          expect(error).toBeInstanceOf(EmployeeHourlyRateDomainError);
          expect((error as EmployeeHourlyRateDomainError).code).toBe(
            EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_HOURLY_RATE,
          );
        }
      },
    );

    it('validateEmployeeExists と validateNotDuplicate が不在・重複を正しく検証する', () => {
      expect(() =>
        EmployeeHourlyRate.validateEmployeeExists('EMP001', {
          employeeId: 'EMP001',
          employeeName: 'トム・デマルコ',
        }),
      ).not.toThrow();

      expect(() => EmployeeHourlyRate.validateEmployeeExists('EMP999', null)).toThrow(
        EmployeeHourlyRateDomainError,
      );

      expect(() => EmployeeHourlyRate.validateNotDuplicate('EMP001', '2026-04-01', null)).not.toThrow();
      try {
        EmployeeHourlyRate.validateNotDuplicate('EMP001', '2026-04-01', SEED_EMPLOYEE_HOURLY_RATES[0]!);
        expect.fail('重複例外が必要');
      } catch (error) {
        expect((error as EmployeeHourlyRateDomainError).code).toBe(
          EMPLOYEE_HOURLY_RATE_ERROR_CODES.DUPLICATE_RATE_KEY,
        );
      }
    });

    it('previousDayOfMonthStart がうるう年・平年・年跨ぎ・大の月/小の月を1日単位で正確に算出する', () => {
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2026-10-01')).toBe('2026-09-30');
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2024-03-01')).toBe('2024-02-29'); // うるう年
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2026-03-01')).toBe('2026-02-28'); // 平年
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2027-01-01')).toBe('2026-12-31'); // 年跨ぎ
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2026-08-01')).toBe('2026-07-31'); // 31日月
      expect(EmployeeHourlyRate.previousDayOfMonthStart('2026-05-01')).toBe('2026-04-30'); // 30日月
    });

    it('resolveEffectivePeriods が正本 Seed Data の終了年月日期待値と100%完全一致する', () => {
      const unordered = [
        SEED_EMPLOYEE_HOURLY_RATES[3]!,
        SEED_EMPLOYEE_HOURLY_RATES[1]!,
        SEED_EMPLOYEE_HOURLY_RATES[2]!,
        SEED_EMPLOYEE_HOURLY_RATES[0]!,
      ];
      expect(EmployeeHourlyRate.resolveEffectivePeriods(unordered)).toEqual(
        EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES,
      );
    });

    it('matchesCriteria は5項目部分一致（大小/全半角区別）および社員フィルタAND判定を行う', () => {
      const item = EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES[0]!;
      const empName = 'トム・デマルコ';

      expect(EmployeeHourlyRate.matchesCriteria(item, empName, '')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, 'EMP001')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, 'デマルコ')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, '2026-04-01')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, '2026-09-30')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, '10000')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, 'emp001')).toBe(false);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, 'デマルコ', 'EMP001')).toBe(true);
      expect(EmployeeHourlyRate.matchesCriteria(item, empName, 'デマルコ', 'EMP002')).toBe(false);
    });
  });

  describe('US2: withHourlyRate による不変更新（複合主キー不変）', () => {
    it('employeeId と startMonth を不変のまま維持し、単価のみ更新した新インスタンスを返す', () => {
      const original = EmployeeHourlyRate.create(SEED_EMPLOYEE_HOURLY_RATES[1]!);
      const updated = original.withHourlyRate(11500);

      expect(updated).not.toBe(original);
      expect(updated.employeeId).toBe('EMP001');
      expect(updated.startMonth).toBe('2026-10-01');
      expect(updated.hourlyRate).toBe(11500);
      expect(original.hourlyRate).toBe(11000);
    });

    it('withHourlyRate で0以下や小数を指定すると INVALID_HOURLY_RATE で拒否する', () => {
      const original = EmployeeHourlyRate.create(SEED_EMPLOYEE_HOURLY_RATES[0]!);
      expect(() => original.withHourlyRate(0)).toThrow(EmployeeHourlyRateDomainError);
      expect(() => original.withHourlyRate(-500)).toThrow(EmployeeHourlyRateDomainError);
      expect(() => original.withHourlyRate(10000.5)).toThrow(EmployeeHourlyRateDomainError);
    });
  });

  describe('US3: validateDeletable による有効期間内工数チェック（Option B2）', () => {
    it('有効期間内に月別案件社員工数が存在する場合、両端境界を含め RATE_USED_BY_WORK_HOURS で拒否する', () => {
      const emp1Rates = SEED_EMPLOYEE_HOURLY_RATES.filter((r) => r.employeeId === 'EMP001');
      const emp1Works = SEED_MONTHLY_EMPLOYEE_WORK_HOURS.filter((w) => w.employeeId === 'EMP001');

      // 2026-04-01〜2026-09-30 期間内に 2026-08-01 / 2026-09-01 が存在
      try {
        EmployeeHourlyRate.validateDeletable(emp1Rates[0]!, emp1Rates, emp1Works);
        expect.fail('削除拒否されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(EmployeeHourlyRateDomainError);
        const domainError = error as EmployeeHourlyRateDomainError;
        expect(domainError.code).toBe(EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_USED_BY_WORK_HOURS);
        expect(domainError.message).toContain('2026-08-01');
        expect(domainError.message).toContain('2026-09-01');
      }

      // 開始年月と完全一致する境界（startMonth === yearMonth: 2026-10-01）も拒否
      expect(() =>
        EmployeeHourlyRate.validateDeletable(emp1Rates[1]!, emp1Rates, emp1Works),
      ).toThrow(EmployeeHourlyRateDomainError);

      // 終了日境界（yearMonth === effectiveEndDate）も拒否
      expect(() =>
        EmployeeHourlyRate.validateDeletable(
          { employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000 },
          [
            { employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000 },
            { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11000 },
          ],
          [{ contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-09-30', workHours: 10 }],
        ),
      ).toThrow(EmployeeHourlyRateDomainError);
    });

    it('有効期間内に工数が0件（期間外のみ存在含む）の場合は削除を許可する', () => {
      const ratesWithFuture = [
        ...SEED_EMPLOYEE_HOURLY_RATES.filter((r) => r.employeeId === 'EMP001'),
        { employeeId: 'EMP001', startMonth: '2027-04-01', hourlyRate: 12000 },
      ];
      const emp1Works = SEED_MONTHLY_EMPLOYEE_WORK_HOURS.filter((w) => w.employeeId === 'EMP001');

      expect(() =>
        EmployeeHourlyRate.validateDeletable(
          { employeeId: 'EMP001', startMonth: '2027-04-01', hourlyRate: 12000 },
          ratesWithFuture,
          emp1Works,
        ),
      ).not.toThrow();
    });
  });
});
