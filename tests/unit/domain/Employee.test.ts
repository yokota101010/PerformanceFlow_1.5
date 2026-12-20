import { describe, expect, it } from 'vitest';
import {
  EMPLOYEE_CONSTRAINTS,
  EMPLOYEE_ERROR_CODES,
  Employee,
  EmployeeDomainError,
} from '../../../src/domain/models';
import { SEED_EMPLOYEES } from '../../fixtures/seedData';

describe('Employee ドメインモデル', () => {
  describe('US1: 生成・単項目検証・採番フォーマット・検索判定', () => {
    it('有効な社員IDと社員名で生成でき、前後空白がトリミングされる', () => {
      const employee = Employee.create({
        employeeId: 'EMP001',
        employeeName: '　 トム・デマルコ 　',
      });

      expect(employee.employeeId).toBe('EMP001');
      expect(employee.employeeName).toBe('トム・デマルコ');
      expect(employee.toProps()).toEqual({
        employeeId: 'EMP001',
        employeeName: 'トム・デマルコ',
      });
    });

    it('社員IDの境界値（EMP001・EMP999）を受理し、不正形式を拒否する', () => {
      expect(Employee.create({ employeeId: 'EMP001', employeeName: 'A' }).employeeId).toBe(
        'EMP001',
      );
      expect(Employee.create({ employeeId: 'EMP999', employeeName: 'A' }).employeeId).toBe(
        'EMP999',
      );

      for (const invalidId of ['EMP000', 'EMP1000', 'EMP01', 'PJ001', 'emp001', '']) {
        try {
          Employee.create({ employeeId: invalidId, employeeName: '有効名' });
          expect.unreachable('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(EmployeeDomainError);
          expect((error as EmployeeDomainError).code).toBe(
            EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_ID,
          );
        }
      }
    });

    it('社員名の文字数境界（1文字・255文字は有効、0文字・空白のみ・256文字はエラー）を検証する', () => {
      const minName = '山';
      const maxName = '山'.repeat(EMPLOYEE_CONSTRAINTS.NAME_MAX_LENGTH);
      const overName = '山'.repeat(EMPLOYEE_CONSTRAINTS.NAME_MAX_LENGTH + 1);

      expect(Employee.create({ employeeId: 'EMP001', employeeName: minName }).employeeName).toBe(
        minName,
      );
      expect(Employee.create({ employeeId: 'EMP002', employeeName: maxName }).employeeName).toBe(
        maxName,
      );

      for (const invalidName of ['', '   ', '　　', overName]) {
        try {
          Employee.create({ employeeId: 'EMP003', employeeName: invalidName });
          expect.unreachable('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(EmployeeDomainError);
          expect((error as EmployeeDomainError).code).toBe(
            EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_NAME,
          );
        }
      }
    });

    it('formatEmployeeId と parseSequence で連番変換および上限超過エラーを検証する', () => {
      expect(Employee.formatEmployeeId(1)).toBe('EMP001');
      expect(Employee.formatEmployeeId(999)).toBe('EMP999');
      expect(Employee.parseSequence('EMP042')).toBe(42);

      expect(() => Employee.formatEmployeeId(0)).toThrow(EmployeeDomainError);
      expect(() => Employee.formatEmployeeId(1.5)).toThrow(EmployeeDomainError);
      try {
        Employee.formatEmployeeId(1000);
        expect.unreachable('上限エラーが送出されるべき');
      } catch (error) {
        expect((error as EmployeeDomainError).code).toBe(
          EMPLOYEE_ERROR_CODES.EMPLOYEE_ID_EXHAUSTED,
        );
      }
    });

    it('matchesKeyword で前後空白トリム後のID・名称部分一致（大小区別）を判定する', () => {
      const employee = Employee.create(SEED_EMPLOYEES[1]!);

      expect(employee.matchesKeyword('')).toBe(true);
      expect(employee.matchesKeyword('   ')).toBe(true);
      expect(employee.matchesKeyword(' マーチン ')).toBe(true);
      expect(employee.matchesKeyword('EMP002')).toBe(true);
      expect(employee.matchesKeyword('emp002')).toBe(false);
      expect(employee.matchesKeyword('該当なし')).toBe(false);
    });
  });

  describe('US2: withEmployeeName（名称更新の不変性）', () => {
    it('社員IDを不変のまま新しい社員名の別インスタンスを生成する', () => {
      const original = Employee.create(SEED_EMPLOYEES[0]!);
      const updated = original.withEmployeeName('  トム・デマルコ（改訂）  ');

      expect(updated).not.toBe(original);
      expect(updated.employeeId).toBe('EMP001');
      expect(updated.employeeName).toBe('トム・デマルコ（改訂）');
      expect(original.employeeName).toBe('トム・デマルコ');
    });
  });

  describe('US3: validateDeletable（2参照先チェックと該当先の完全明示）', () => {
    it('両方 false の場合は削除を許可する', () => {
      expect(() =>
        Employee.validateDeletable({ hasHourlyRates: false, hasWorkHours: false }, 'EMP003'),
      ).not.toThrow();
    });

    it('両方 true の場合は社員時間単価・月別案件社員工数の双方を明示して拒否する', () => {
      try {
        Employee.validateDeletable({ hasHourlyRates: true, hasWorkHours: true }, 'EMP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(EmployeeDomainError);
        const domainError = error as EmployeeDomainError;
        expect(domainError.code).toBe(EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('社員時間単価');
        expect(domainError.message).toContain('月別案件社員工数');
      }
    });

    it('社員時間単価のみ true の場合は社員時間単価のみを明示する', () => {
      try {
        Employee.validateDeletable({ hasHourlyRates: true, hasWorkHours: false }, 'EMP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        const domainError = error as EmployeeDomainError;
        expect(domainError.code).toBe(EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('社員時間単価');
        expect(domainError.message).not.toContain('月別案件社員工数');
      }
    });

    it('月別案件社員工数のみ true の場合は月別案件社員工数のみを明示する', () => {
      try {
        Employee.validateDeletable({ hasHourlyRates: false, hasWorkHours: true }, 'EMP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        const domainError = error as EmployeeDomainError;
        expect(domainError.code).toBe(EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS);
        expect(domainError.message).not.toContain('社員時間単価');
        expect(domainError.message).toContain('月別案件社員工数');
      }
    });
  });
});
