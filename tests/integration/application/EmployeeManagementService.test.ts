import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeManagementService } from '../../../src/application/services/EmployeeManagementService';
import { EMPLOYEE_ERROR_CODES, EmployeeDomainError } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import {
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeManagementService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  function createService(): EmployeeManagementService {
    return new EmployeeManagementService(
      RepositoryRegistry.getEmployeeRepository(),
      RepositoryRegistry.getEmployeeHourlyRateRepository(),
      RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
    );
  }

  describe('US1: register（新規登録・同姓同名許容）', () => {
    it('0件の状態から新規登録すると EMP001 が自動採番される', async () => {
      const service = createService();

      const created = await service.register({ employeeName: '初回社員' });
      expect(created).toEqual({ employeeId: 'EMP001', employeeName: '初回社員' });
    });

    it('正本 Seed Data 投入状態から新規登録でき、同姓同名も別IDで登録できる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const service = createService();

      const emp3 = await service.register({ employeeName: '  マーチン・ファウラー  ' });
      expect(emp3).toEqual({ employeeId: 'EMP003', employeeName: 'マーチン・ファウラー' });

      // 同姓同名も許容される（UQ制約なし）
      const emp4 = await service.register({ employeeName: 'トム・デマルコ' });
      expect(emp4).toEqual({ employeeId: 'EMP004', employeeName: 'トム・デマルコ' });
    });

    it('空文字・空白のみ・256文字以上は INVALID_EMPLOYEE_NAME エラーとなる', async () => {
      const service = createService();

      await expect(service.register({ employeeName: '   ' })).rejects.toBeInstanceOf(
        EmployeeDomainError,
      );
      await expect(service.register({ employeeName: 'あ'.repeat(256) })).rejects.toMatchObject({
        code: EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_NAME,
      });
    });

    it('採番上限（EMP999）超過時は EMPLOYEE_ID_EXHAUSTED エラーとなる', async () => {
      RepositoryRegistry.seedEmployees(
        [{ employeeId: 'EMP999', employeeName: '上限社員' }],
        [],
        [],
        999,
      );
      const service = createService();

      await expect(service.register({ employeeName: '超過社員' })).rejects.toMatchObject({
        code: EMPLOYEE_ERROR_CODES.EMPLOYEE_ID_EXHAUSTED,
      });
    });
  });

  describe('US2: update（名称更新・同姓同名許容）', () => {
    it('既存社員の名称のみを更新でき、他社員と同姓同名への変更も許容される', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES);
      const service = createService();

      const updated = await service.update({
        employeeId: 'EMP001',
        employeeName: 'ロバート・マーチン',
      });

      expect(updated).toEqual({
        employeeId: 'EMP001',
        employeeName: 'ロバート・マーチン',
      });
      expect((await RepositoryRegistry.getEmployeeRepository().findById('EMP001'))?.employeeName).toBe(
        'ロバート・マーチン',
      );
    });

    it('存在しない社員IDの更新は EMPLOYEE_NOT_FOUND エラーとなり、不正名称は拒否される', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES);
      const service = createService();

      await expect(
        service.update({ employeeId: 'EMP999', employeeName: '存在しない社員' }),
      ).rejects.toMatchObject({
        code: EMPLOYEE_ERROR_CODES.EMPLOYEE_NOT_FOUND,
      });

      await expect(
        service.update({ employeeId: 'EMP001', employeeName: '   ' }),
      ).rejects.toMatchObject({
        code: EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_NAME,
      });
    });
  });

  describe('US3: delete（2参照先チェック付き削除）', () => {
    it('正本 Seed Data の EMP001 は社員時間単価・月別案件社員工数の双方を明示して削除拒否される', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const service = createService();

      try {
        await service.delete({ employeeId: 'EMP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const domainError = error as EmployeeDomainError;
        expect(domainError.code).toBe(EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('社員時間単価');
        expect(domainError.message).toContain('月別案件社員工数');
      }
      expect(await RepositoryRegistry.getEmployeeRepository().findById('EMP001')).not.toBeNull();
    });

    it('社員時間単価のみ紐づく場合は社員時間単価のみ、工数のみ紐づく場合は工数のみ明示して拒否される', async () => {
      const service = createService();

      // 単価履歴のみ
      RepositoryRegistry.seedEmployees(
        [{ employeeId: 'EMP001', employeeName: '単価のみ社員' }],
        [{ employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000 }],
        [],
      );
      try {
        await service.delete({ employeeId: 'EMP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const message = (error as EmployeeDomainError).message;
        expect(message).toContain('社員時間単価');
        expect(message).not.toContain('月別案件社員工数');
      }

      // 工数のみ
      RepositoryRegistry.seedEmployees(
        [{ employeeId: 'EMP001', employeeName: '工数のみ社員' }],
        [],
        [{ contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-08-01', workHours: 160 }],
      );
      try {
        await service.delete({ employeeId: 'EMP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const message = (error as EmployeeDomainError).message;
        expect(message).not.toContain('社員時間単価');
        expect(message).toContain('月別案件社員工数');
      }
    });

    it('関連データが0件の EMP003 は削除でき、次の新規登録は EMP004（単調増加）となる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const service = createService();

      const emp3 = await service.register({ employeeName: '削除対象社員' });
      expect(emp3.employeeId).toBe('EMP003');

      await service.delete({ employeeId: 'EMP003' });
      expect(await RepositoryRegistry.getEmployeeRepository().findById('EMP003')).toBeNull();

      const emp4 = await service.register({ employeeName: '削除後の次社員' });
      expect(emp4.employeeId).toBe('EMP004');
    });

    it('存在しない社員IDの削除は EMPLOYEE_NOT_FOUND エラーとなる', async () => {
      const service = createService();

      await expect(service.delete({ employeeId: 'EMP999' })).rejects.toMatchObject({
        code: EMPLOYEE_ERROR_CODES.EMPLOYEE_NOT_FOUND,
      });
    });
  });
});
