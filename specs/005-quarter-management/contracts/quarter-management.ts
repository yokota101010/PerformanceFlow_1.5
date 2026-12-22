/**
 * S05 (005-quarter-management): インターフェース契約仕様
 *
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

export type QuarterCode = '1Q' | '2Q' | '3Q' | '4Q';
export type HalfYearType = '上期' | '下期';

export interface QuarterProps {
  readonly quarterCode: QuarterCode;
  readonly halfYearType: HalfYearType;
  readonly periodLabel: string;
}

export interface QuarterInput {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

/** 実装時の具象エンティティ `Quarter`（`implements QuarterProps`）の振る舞い契約 */
export interface QuarterEntityContract extends QuarterProps {
  /** quarterCode を不変のまま維持し、期区分・期間を更新した新しい不変インスタンスを返す */
  withDetails(newHalfYearType: string, newPeriodLabel: string): QuarterEntityContract;
  /** キーワード部分一致（quarterCode / halfYearType / periodLabel・大小/全半角区別） */
  matchesKeyword(keyword: string): boolean;
  toProps(): QuarterProps;
}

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

export interface QuarterDomainErrorContract extends Error {
  readonly code: QuarterErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

/** 自然キー（1Q〜4Q）マスタの Quarter リポジトリ契約（自動採番メソッドなし） */
export interface QuarterRepository {
  /** 登録済みの全四半期区分を 1Q → 2Q → 3Q → 4Q 順で取得する */
  findAll(): Promise<readonly QuarterEntityContract[]>;
  /** 指定した quarterCode の四半期区分を取得する（存在しない場合は null） */
  findById(quarterCode: string): Promise<QuarterEntityContract | null>;
  /** 四半期区分を新規保存または上書き保存する（単一集約） */
  save(quarter: QuarterEntityContract): Promise<void>;
  /** 指定した quarterCode の四半期区分を削除する */
  delete(quarterCode: string): Promise<void>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

export interface RegisterQuarterCommand {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

export interface UpdateQuarterCommand {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

export interface DeleteQuarterCommand {
  readonly quarterCode: string;
}

export interface SearchQuartersCriteria {
  readonly keyword?: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface QuarterManagementUseCase {
  register(command: RegisterQuarterCommand): Promise<QuarterProps>;
  update(command: UpdateQuarterCommand): Promise<QuarterProps>;
  delete(command: DeleteQuarterCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface QuarterListQuery {
  list(criteria?: SearchQuartersCriteria): Promise<readonly QuarterProps[]>;
  findById(quarterCode: string): Promise<QuarterProps | null>;
}
