/**
 * Project 集約のドメインエラーコード定数
 */
export const PROJECT_ERROR_CODES = {
  INVALID_PROJECT_ID: 'INVALID_PROJECT_ID',
  INVALID_PROJECT_NAME: 'INVALID_PROJECT_NAME',
  DUPLICATE_PROJECT_NAME: 'DUPLICATE_PROJECT_NAME',
  PROJECT_NOT_FOUND: 'PROJECT_NOT_FOUND',
  PROJECT_HAS_RELATED_MATTERS: 'PROJECT_HAS_RELATED_MATTERS',
  PROJECT_ID_EXHAUSTED: 'PROJECT_ID_EXHAUSTED',
} as const;

export type ProjectErrorCode =
  (typeof PROJECT_ERROR_CODES)[keyof typeof PROJECT_ERROR_CODES];

/**
 * Project ドメインルールの違反を表す明示的な例外クラス
 */
export class ProjectDomainError extends Error {
  readonly code: ProjectErrorCode;

  constructor(code: ProjectErrorCode, message: string) {
    super(message);
    this.name = 'ProjectDomainError';
    this.code = code;
  }
}
