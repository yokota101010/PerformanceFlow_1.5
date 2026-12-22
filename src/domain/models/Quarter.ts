import { QUARTER_ERROR_CODES, QuarterDomainError } from './QuarterErrors';
import type { HalfYearType, QuarterCode, QuarterProps } from './types';

export interface QuarterInput {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

export const QUARTER_CONSTRAINTS = {
  VALID_CODES: ['1Q', '2Q', '3Q', '4Q'] as readonly QuarterCode[],
  VALID_HALF_YEAR_TYPES: ['上期', '下期'] as readonly HalfYearType[],
  PERIOD_LABEL_MIN_LENGTH: 1,
  PERIOD_LABEL_MAX_LENGTH: 255,
} as const;

const QUARTER_CODE_ORDER: Readonly<Record<QuarterCode, number>> = {
  '1Q': 1,
  '2Q': 2,
  '3Q': 3,
  '4Q': 4,
};

const EXPECTED_HALF_YEAR_BY_CODE: Readonly<Record<QuarterCode, HalfYearType>> = {
  '1Q': '上期',
  '2Q': '上期',
  '3Q': '下期',
  '4Q': '下期',
};

/**
 * `.specify/memory/domain-model.md` に基づく標準 4 区分マスタ定数
 * - 本番初回起動時（LocalStorage キー未存在時）の自動初期投入に使用する
 */
export const DEFAULT_QUARTERS: readonly QuarterProps[] = [
  { quarterCode: '1Q', halfYearType: '上期', periodLabel: '`YYYY` 年4月 ～ `YYYY` 年6月' },
  { quarterCode: '2Q', halfYearType: '上期', periodLabel: '`YYYY` 年7月 ～ `YYYY` 年9月' },
  { quarterCode: '3Q', halfYearType: '下期', periodLabel: '`YYYY` 年10月 ～ `YYYY` 年12月' },
  { quarterCode: '4Q', halfYearType: '下期', periodLabel: '`YYYY+1` 年1月 ～ `YYYY+1` 年3月' },
] as const;

function isQuarterCode(value: string): value is QuarterCode {
  return (QUARTER_CONSTRAINTS.VALID_CODES as readonly string[]).includes(value);
}

function isHalfYearType(value: string): value is HalfYearType {
  return (QUARTER_CONSTRAINTS.VALID_HALF_YEAR_TYPES as readonly string[]).includes(value);
}

/**
 * 四半期区分集約ルートエンティティ
 * - data-model.md の Quarter.quarterCode / Quarter.halfYearType / Quarter.periodLabel 制約をカプセル化する
 * - Option A 準拠：1Q・2Q は上期のみ、3Q・4Q は下期のみ許可する
 */
export class Quarter implements QuarterProps {
  readonly quarterCode: QuarterCode;
  readonly halfYearType: HalfYearType;
  readonly periodLabel: string;

  constructor(props: QuarterProps) {
    const validatedCode = Quarter.validateQuarterCode(props.quarterCode);
    const validatedHalfYear = Quarter.validateHalfYearType(props.halfYearType);
    Quarter.validateHalfYearConsistency(validatedCode, validatedHalfYear);
    const normalizedLabel = Quarter.validateAndNormalizePeriodLabel(props.periodLabel);

    this.quarterCode = validatedCode;
    this.halfYearType = validatedHalfYear;
    this.periodLabel = normalizedLabel;
  }

  static create(input: QuarterInput): Quarter {
    const validatedCode = Quarter.validateQuarterCode(input.quarterCode);
    const validatedHalfYear = Quarter.validateHalfYearType(input.halfYearType);
    Quarter.validateHalfYearConsistency(validatedCode, validatedHalfYear);
    const normalizedLabel = Quarter.validateAndNormalizePeriodLabel(input.periodLabel);

    return new Quarter({
      quarterCode: validatedCode,
      halfYearType: validatedHalfYear,
      periodLabel: normalizedLabel,
    });
  }

  static validateQuarterCode(quarterCode: string): QuarterCode {
    const normalized = quarterCode.trim();
    if (!isQuarterCode(normalized)) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.INVALID_QUARTER_CODE,
        `四半期区分は 1Q・2Q・3Q・4Q のいずれかを指定してください（指定値: "${quarterCode}"）。`,
      );
    }
    return normalized;
  }

  static validateHalfYearType(halfYearType: string): HalfYearType {
    const normalized = halfYearType.trim();
    if (!isHalfYearType(normalized)) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.INVALID_HALF_YEAR_TYPE,
        `期区分は「上期」または「下期」を指定してください（指定値: "${halfYearType}"）。`,
      );
    }
    return normalized;
  }

  static expectedHalfYearType(quarterCode: QuarterCode): HalfYearType {
    return EXPECTED_HALF_YEAR_BY_CODE[quarterCode];
  }

  static validateHalfYearConsistency(quarterCode: QuarterCode, halfYearType: HalfYearType): void {
    const expected = Quarter.expectedHalfYearType(quarterCode);
    if (halfYearType !== expected) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.HALF_YEAR_MISMATCH,
        `四半期区分 ${quarterCode} の期区分は「${expected}」を指定してください（指定値: 「${halfYearType}」）。`,
      );
    }
  }

  static validateAndNormalizePeriodLabel(periodLabel: string): string {
    const normalized = periodLabel.trim();
    if (normalized.length < QUARTER_CONSTRAINTS.PERIOD_LABEL_MIN_LENGTH) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL,
        '期間を入力してください。',
      );
    }
    if (normalized.length > QUARTER_CONSTRAINTS.PERIOD_LABEL_MAX_LENGTH) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL,
        `期間は${QUARTER_CONSTRAINTS.PERIOD_LABEL_MAX_LENGTH}文字以内で入力してください。`,
      );
    }
    return normalized;
  }

  /**
   * 主キー重複検証（自然キー 1Q〜4Q の重複登録を拒否する）
   */
  static validateNotDuplicate(quarterCode: QuarterCode, existing: QuarterProps | null): void {
    if (existing) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.DUPLICATE_QUARTER_CODE,
        `四半期区分 ${quarterCode} は既に登録されています。`,
      );
    }
  }

  /**
   * 1Q → 2Q → 3Q → 4Q の決定的昇順比較
   */
  static compare(a: QuarterProps, b: QuarterProps): number {
    return QUARTER_CODE_ORDER[a.quarterCode] - QUARTER_CODE_ORDER[b.quarterCode];
  }

  /**
   * 主キー（quarterCode）を不変のまま維持し、期区分および期間を更新した不変インスタンスを返す
   */
  withDetails(newHalfYearType: string, newPeriodLabel: string): Quarter {
    return Quarter.create({
      quarterCode: this.quarterCode,
      halfYearType: newHalfYearType,
      periodLabel: newPeriodLabel,
    });
  }

  /**
   * キーワード（前後空白トリム後の3項目部分一致・大小/全半角区別）に一致するかを判定する
   */
  matchesKeyword(keyword: string): boolean {
    const normalized = keyword.trim();
    if (normalized.length === 0) {
      return true;
    }
    return (
      this.quarterCode.includes(normalized) ||
      this.halfYearType.includes(normalized) ||
      this.periodLabel.includes(normalized)
    );
  }

  toProps(): QuarterProps {
    return {
      quarterCode: this.quarterCode,
      halfYearType: this.halfYearType,
      periodLabel: this.periodLabel,
    };
  }
}
