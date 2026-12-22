/**
 * Quarter 集約のドメインエラーコード定数
 */
export const QUARTER_ERROR_CODES = {
  INVALID_QUARTER_CODE: 'INVALID_QUARTER_CODE',
  INVALID_HALF_YEAR_TYPE: 'INVALID_HALF_YEAR_TYPE',
  HALF_YEAR_MISMATCH: 'HALF_YEAR_MISMATCH',
  INVALID_PERIOD_LABEL: 'INVALID_PERIOD_LABEL',
  DUPLICATE_QUARTER_CODE: 'DUPLICATE_QUARTER_CODE',
  QUARTER_NOT_FOUND: 'QUARTER_NOT_FOUND',
} as const;

export type QuarterErrorCode =
  (typeof QUARTER_ERROR_CODES)[keyof typeof QUARTER_ERROR_CODES];

/**
 * Quarter ドメインルールの違反を表す明示的な例外クラス
 */
export class QuarterDomainError extends Error {
  readonly code: QuarterErrorCode;

  constructor(code: QuarterErrorCode, message: string) {
    super(message);
    this.name = 'QuarterDomainError';
    this.code = code;
  }
}
