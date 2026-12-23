/**
 * EmployeeHourlyRate 集約のドメインエラーコード定数
 */
export const EMPLOYEE_HOURLY_RATE_ERROR_CODES = {
  INVALID_EMPLOYEE_ID: 'INVALID_EMPLOYEE_ID',
  INVALID_START_MONTH: 'INVALID_START_MONTH',
  INVALID_HOURLY_RATE: 'INVALID_HOURLY_RATE',
  EMPLOYEE_NOT_FOUND: 'EMPLOYEE_NOT_FOUND',
  DUPLICATE_RATE_KEY: 'DUPLICATE_RATE_KEY',
  RATE_NOT_FOUND: 'RATE_NOT_FOUND',
  RATE_USED_BY_WORK_HOURS: 'RATE_USED_BY_WORK_HOURS',
} as const;

export type EmployeeHourlyRateErrorCode =
  (typeof EMPLOYEE_HOURLY_RATE_ERROR_CODES)[keyof typeof EMPLOYEE_HOURLY_RATE_ERROR_CODES];

/**
 * EmployeeHourlyRate ドメインルールの違反を表す明示的な例外クラス
 */
export class EmployeeHourlyRateDomainError extends Error {
  readonly code: EmployeeHourlyRateErrorCode;

  constructor(code: EmployeeHourlyRateErrorCode, message: string) {
    super(message);
    this.name = 'EmployeeHourlyRateDomainError';
    this.code = code;
  }
}
