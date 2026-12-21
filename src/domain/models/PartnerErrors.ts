/**
 * Partner 集約のドメインエラーコード定数
 */
export const PARTNER_ERROR_CODES = {
  INVALID_PARTNER_ID: 'INVALID_PARTNER_ID',
  INVALID_PARTNER_NAME: 'INVALID_PARTNER_NAME',
  DUPLICATE_PARTNER_NAME: 'DUPLICATE_PARTNER_NAME',
  PARTNER_NOT_FOUND: 'PARTNER_NOT_FOUND',
  PARTNER_HAS_RELATED_RECORDS: 'PARTNER_HAS_RELATED_RECORDS',
  PARTNER_ID_EXHAUSTED: 'PARTNER_ID_EXHAUSTED',
} as const;

export type PartnerErrorCode =
  (typeof PARTNER_ERROR_CODES)[keyof typeof PARTNER_ERROR_CODES];

/**
 * Partner ドメインルールの違反を表す明示的な例外クラス
 */
export class PartnerDomainError extends Error {
  readonly code: PartnerErrorCode;

  constructor(code: PartnerErrorCode, message: string) {
    super(message);
    this.name = 'PartnerDomainError';
    this.code = code;
  }
}
