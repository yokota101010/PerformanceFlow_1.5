import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUARTERS,
  QUARTER_CONSTRAINTS,
  QUARTER_ERROR_CODES,
  Quarter,
  QuarterDomainError,
} from '../../../src/domain/models';

describe('Quarter ドメインモデル', () => {
  describe('US1: 生成・定義域・整合性制約・PK重複検証・ソート・検索', () => {
    it('標準4区分（1Q〜4Q）の有効値および1文字・255文字境界で不変インスタンスを生成できる', () => {
      const q1 = Quarter.create({
        quarterCode: ' 1Q ',
        halfYearType: ' 上期 ',
        periodLabel: '　`YYYY` 年4月 ～ `YYYY` 年6月  ',
      });
      expect(q1.toProps()).toEqual({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: '`YYYY` 年4月 ～ `YYYY` 年6月',
      });

      const qMin = Quarter.create({
        quarterCode: '2Q',
        halfYearType: '上期',
        periodLabel: '夏',
      });
      expect(qMin.periodLabel).toBe('夏');

      const qMax = Quarter.create({
        quarterCode: '4Q',
        halfYearType: '下期',
        periodLabel: 'あ'.repeat(QUARTER_CONSTRAINTS.PERIOD_LABEL_MAX_LENGTH),
      });
      expect(qMax.periodLabel).toHaveLength(255);
      expect(DEFAULT_QUARTERS).toHaveLength(4);
    });

    it.each(['0Q', '5Q', '1q', '１Ｑ', ''])(
      '定義域外の四半期区分コード "%s" を INVALID_QUARTER_CODE で拒否する',
      (invalidCode) => {
        try {
          Quarter.create({
            quarterCode: invalidCode,
            halfYearType: '上期',
            periodLabel: 'テスト期間',
          });
          expect.fail('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(QuarterDomainError);
          expect((error as QuarterDomainError).code).toBe(QUARTER_ERROR_CODES.INVALID_QUARTER_CODE);
        }
      },
    );

    it.each(['前期', '通期', 'かみき', ''])(
      '定義域外の期区分 "%s" を INVALID_HALF_YEAR_TYPE で拒否する',
      (invalidHalfYear) => {
        try {
          Quarter.create({
            quarterCode: '1Q',
            halfYearType: invalidHalfYear,
            periodLabel: 'テスト期間',
          });
          expect.fail('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(QuarterDomainError);
          expect((error as QuarterDomainError).code).toBe(
            QUARTER_ERROR_CODES.INVALID_HALF_YEAR_TYPE,
          );
        }
      },
    );

    it.each([
      ['1Q', '下期'],
      ['2Q', '下期'],
      ['3Q', '上期'],
      ['4Q', '上期'],
    ])('四半期区分 %s と期区分 %s の矛盾を HALF_YEAR_MISMATCH で拒否する', (code, halfYear) => {
      try {
        Quarter.create({
          quarterCode: code,
          halfYearType: halfYear,
          periodLabel: 'テスト期間',
        });
        expect.fail('整合性例外が送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(QuarterDomainError);
        expect((error as QuarterDomainError).code).toBe(QUARTER_ERROR_CODES.HALF_YEAR_MISMATCH);
      }
    });

    it('空文字・空白のみ・256文字以上の期間を INVALID_PERIOD_LABEL で拒否する', () => {
      for (const invalidLabel of ['', '   ', '　　', 'あ'.repeat(256)]) {
        try {
          Quarter.create({
            quarterCode: '1Q',
            halfYearType: '上期',
            periodLabel: invalidLabel,
          });
          expect.fail('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(QuarterDomainError);
          expect((error as QuarterDomainError).code).toBe(
            QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL,
          );
        }
      }
    });

    it('validateNotDuplicate は既存が存在する場合 DUPLICATE_QUARTER_CODE を送出する', () => {
      expect(() => Quarter.validateNotDuplicate('1Q', null)).not.toThrow();
      try {
        Quarter.validateNotDuplicate('1Q', DEFAULT_QUARTERS[0]!);
        expect.fail('重複例外が必要');
      } catch (error) {
        expect(error).toBeInstanceOf(QuarterDomainError);
        expect((error as QuarterDomainError).code).toBe(QUARTER_ERROR_CODES.DUPLICATE_QUARTER_CODE);
      }
    });

    it('compare は 1Q → 2Q → 3Q → 4Q の昇順で比較し、matchesKeyword は3項目部分一致（大小/全半角区別）を判定する', () => {
      const unordered = [DEFAULT_QUARTERS[3]!, DEFAULT_QUARTERS[0]!, DEFAULT_QUARTERS[2]!, DEFAULT_QUARTERS[1]!];
      const sorted = [...unordered].sort(Quarter.compare);
      expect(sorted.map((q) => q.quarterCode)).toEqual(['1Q', '2Q', '3Q', '4Q']);

      const q3 = Quarter.create(DEFAULT_QUARTERS[2]!);
      expect(q3.matchesKeyword('')).toBe(true);
      expect(q3.matchesKeyword('  ')).toBe(true);
      expect(q3.matchesKeyword('3Q')).toBe(true);
      expect(q3.matchesKeyword('下期')).toBe(true);
      expect(q3.matchesKeyword('10月')).toBe(true);
      expect(q3.matchesKeyword(' 10月 ')).toBe(true);
      expect(q3.matchesKeyword('3q')).toBe(false);
      expect(q3.matchesKeyword('３Ｑ')).toBe(false);
      expect(q3.matchesKeyword('上期')).toBe(false);
    });
  });

  describe('US2: withDetails による不変更新（quarterCode 不変・整合性制約適用）', () => {
    it('quarterCode を維持したまま整合する期区分と期間を更新した新インスタンスを返す', () => {
      const original = Quarter.create(DEFAULT_QUARTERS[0]!);
      const updated = original.withDetails('上期', '  YYYY年4月〜6月（第1四半期）　');

      expect(updated).not.toBe(original);
      expect(updated.quarterCode).toBe('1Q');
      expect(updated.halfYearType).toBe('上期');
      expect(updated.periodLabel).toBe('YYYY年4月〜6月（第1四半期）');
      expect(original.periodLabel).toBe(DEFAULT_QUARTERS[0]!.periodLabel);
    });

    it('withDetails で矛盾する期区分や不正な期間を指定すると例外を送出する', () => {
      const q1 = Quarter.create(DEFAULT_QUARTERS[0]!);
      expect(() => q1.withDetails('下期', '有効な期間')).toThrow(QuarterDomainError);
      expect(() => q1.withDetails('上期', '   ')).toThrow(QuarterDomainError);
      expect(() => q1.withDetails('上期', 'a'.repeat(256))).toThrow(QuarterDomainError);
    });
  });
});
