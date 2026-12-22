/**
 * Member 集約のドメインエラーコード定数
 */
export const MEMBER_ERROR_CODES = {
  INVALID_MEMBER_ID: 'INVALID_MEMBER_ID',
  INVALID_PARTNER_ID: 'INVALID_PARTNER_ID',
  INVALID_MEMBER_NAME: 'INVALID_MEMBER_NAME',
  PARTNER_NOT_FOUND: 'PARTNER_NOT_FOUND',
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  MEMBER_HAS_RELATED_RECORDS: 'MEMBER_HAS_RELATED_RECORDS',
  MEMBER_ID_EXHAUSTED: 'MEMBER_ID_EXHAUSTED',
} as const;

export type MemberErrorCode =
  (typeof MEMBER_ERROR_CODES)[keyof typeof MEMBER_ERROR_CODES];

/**
 * Member ドメインルールの違反を表す明示的な例外クラス
 */
export class MemberDomainError extends Error {
  readonly code: MemberErrorCode;

  constructor(code: MemberErrorCode, message: string) {
    super(message);
    this.name = 'MemberDomainError';
    this.code = code;
  }
}
