/**
 * Employee 集約のドメインエラーコード定数
 */
export const EMPLOYEE_ERROR_CODES = {
  INVALID_EMPLOYEE_ID: 'INVALID_EMPLOYEE_ID',
  INVALID_EMPLOYEE_NAME: 'INVALID_EMPLOYEE_NAME',
  EMPLOYEE_NOT_FOUND: 'EMPLOYEE_NOT_FOUND',
  EMPLOYEE_HAS_RELATED_RECORDS: 'EMPLOYEE_HAS_RELATED_RECORDS',
  EMPLOYEE_ID_EXHAUSTED: 'EMPLOYEE_ID_EXHAUSTED',
} as const;

export type EmployeeErrorCode =
  (typeof EMPLOYEE_ERROR_CODES)[keyof typeof EMPLOYEE_ERROR_CODES];

/**
 * Employee ドメインルールの違反を表す明示的な例外クラス
 */
export class EmployeeDomainError extends Error {
  readonly code: EmployeeErrorCode;

  constructor(code: EmployeeErrorCode, message: string) {
    super(message);
    this.name = 'EmployeeDomainError';
    this.code = code;
  }
}
