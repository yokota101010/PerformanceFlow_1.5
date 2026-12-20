import { EMPLOYEE_ERROR_CODES, EmployeeDomainError } from './EmployeeErrors';
import type { EmployeeProps } from './types';

export const EMPLOYEE_CONSTRAINTS = {
  ID_PREFIX: 'EMP',
  ID_DIGITS: 3,
  ID_MIN_SEQUENCE: 1,
  ID_MAX_SEQUENCE: 999,
  ID_PATTERN: /^EMP(?!000)\d{3}$/,
  NAME_MIN_LENGTH: 1,
  NAME_MAX_LENGTH: 255,
} as const;

export interface EmployeeDeletionReferences {
  readonly hasHourlyRates: boolean;
  readonly hasWorkHours: boolean;
}

const REFERENCE_LABELS = {
  HOURLY_RATES: '社員時間単価',
  WORK_HOURS: '月別案件社員工数',
} as const;

/**
 * 社員集約ルートエンティティ
 * - data-model.md の Employee.employeeId / Employee.employeeName 制約および関連検証をカプセル化する
 * - 社員名には一意制約（UQ）が存在しないため同姓同名を許容する
 */
export class Employee implements EmployeeProps {
  readonly employeeId: string;
  readonly employeeName: string;

  constructor(props: EmployeeProps) {
    Employee.validateEmployeeId(props.employeeId);
    const normalizedName = Employee.validateAndNormalizeName(props.employeeName);

    this.employeeId = props.employeeId;
    this.employeeName = normalizedName;
  }

  static create(props: EmployeeProps): Employee {
    return new Employee(props);
  }

  static validateEmployeeId(employeeId: string): void {
    if (!EMPLOYEE_CONSTRAINTS.ID_PATTERN.test(employeeId)) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_ID,
        `社員IDは EMP001〜EMP999 の形式で指定してください（指定値: "${employeeId}"）。`,
      );
    }
  }

  static normalizeName(name: string): string {
    return name.trim();
  }

  static validateAndNormalizeName(name: string): string {
    const normalized = Employee.normalizeName(name);
    if (normalized.length < EMPLOYEE_CONSTRAINTS.NAME_MIN_LENGTH) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_NAME,
        '社員名を入力してください。',
      );
    }
    if (normalized.length > EMPLOYEE_CONSTRAINTS.NAME_MAX_LENGTH) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_NAME,
        `社員名は${EMPLOYEE_CONSTRAINTS.NAME_MAX_LENGTH}文字以内で入力してください。`,
      );
    }
    return normalized;
  }

  /**
   * 単調増加連番（1〜999）から EMPnnn 形式の社員IDを生成する
   */
  static formatEmployeeId(sequence: number): string {
    if (!Number.isInteger(sequence) || sequence < EMPLOYEE_CONSTRAINTS.ID_MIN_SEQUENCE) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.INVALID_EMPLOYEE_ID,
        `不正な社員連番です（指定値: ${sequence}）。`,
      );
    }
    if (sequence > EMPLOYEE_CONSTRAINTS.ID_MAX_SEQUENCE) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.EMPLOYEE_ID_EXHAUSTED,
        `社員IDの採番上限（${EMPLOYEE_CONSTRAINTS.ID_PREFIX}${EMPLOYEE_CONSTRAINTS.ID_MAX_SEQUENCE}）に達しました。`,
      );
    }
    return `${EMPLOYEE_CONSTRAINTS.ID_PREFIX}${String(sequence).padStart(EMPLOYEE_CONSTRAINTS.ID_DIGITS, '0')}`;
  }

  /**
   * EMPnnn 形式の社員IDから連番数値を抽出する
   */
  static parseSequence(employeeId: string): number {
    Employee.validateEmployeeId(employeeId);
    return Number.parseInt(employeeId.slice(EMPLOYEE_CONSTRAINTS.ID_PREFIX.length), 10);
  }

  /**
   * 複数集約にまたがる削除可否検証（参照整合性ルール）
   * - 社員時間単価・月別案件社員工数のうち、該当する参照先をすべて明示して削除を拒否する
   */
  static validateDeletable(references: EmployeeDeletionReferences, employeeId: string): void {
    const blockingTargets: string[] = [];
    if (references.hasHourlyRates) {
      blockingTargets.push(REFERENCE_LABELS.HOURLY_RATES);
    }
    if (references.hasWorkHours) {
      blockingTargets.push(REFERENCE_LABELS.WORK_HOURS);
    }
    if (blockingTargets.length > 0) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS,
        `社員 ${employeeId} には ${blockingTargets.join('・')} が紐づいているため削除できません。`,
      );
    }
  }

  /**
   * 社員IDを不変のまま維持し、新しい社員名を持つ不変インスタンスを返す
   */
  withEmployeeName(newName: string): Employee {
    return new Employee({
      employeeId: this.employeeId,
      employeeName: newName,
    });
  }

  /**
   * キーワード（前後空白トリム後の文字列部分一致・大小/全半角区別）に一致するかを判定する
   */
  matchesKeyword(keyword: string): boolean {
    const normalized = keyword.trim();
    if (normalized.length === 0) {
      return true;
    }
    return this.employeeId.includes(normalized) || this.employeeName.includes(normalized);
  }

  toProps(): EmployeeProps {
    return {
      employeeId: this.employeeId,
      employeeName: this.employeeName,
    };
  }
}
