import { beforeEach, describe, expect, it } from 'vitest';
import { QuarterManagementService } from '../../../src/application/services/QuarterManagementService';
import { QUARTER_ERROR_CODES } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_QUARTERS } from '../../fixtures/seedData';

describe('QuarterManagementService 結合テスト', () => {
  let service: QuarterManagementService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    service = new QuarterManagementService(RepositoryRegistry.getQuarterRepository());
  });

  describe('US1: register（新規登録・PK重複禁止・定義域および整合性制約）', () => {
    it('空状態から新規登録でき、重複登録は DUPLICATE_QUARTER_CODE で拒否される', async () => {
      const created = await service.register({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: '  `YYYY` 年4月 ～ `YYYY` 年6月  ',
      });
      expect(created).toEqual({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: '`YYYY` 年4月 ～ `YYYY` 年6月',
      });

      await expect(
        service.register({
          quarterCode: '1Q',
          halfYearType: '上期',
          periodLabel: '重複テスト',
        }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.DUPLICATE_QUARTER_CODE });
    });

    it('定義域外・整合性違反・不正期間での新規登録を拒否する', async () => {
      await expect(
        service.register({ quarterCode: '5Q', halfYearType: '下期', periodLabel: 'テスト' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.INVALID_QUARTER_CODE });

      await expect(
        service.register({ quarterCode: '1Q', halfYearType: '通期', periodLabel: 'テスト' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.INVALID_HALF_YEAR_TYPE });

      await expect(
        service.register({ quarterCode: '1Q', halfYearType: '下期', periodLabel: 'テスト' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.HALF_YEAR_MISMATCH });

      await expect(
        service.register({ quarterCode: '3Q', halfYearType: '上期', periodLabel: 'テスト' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.HALF_YEAR_MISMATCH });

      await expect(
        service.register({ quarterCode: '1Q', halfYearType: '上期', periodLabel: '   ' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL });

      await expect(
        service.register({ quarterCode: '1Q', halfYearType: '上期', periodLabel: 'あ'.repeat(256) }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL });
    });
  });

  describe('US2: update（期区分・期間更新・PK不変・整合性制約）', () => {
    it('既存四半期区分の期間を更新でき、quarterCode は不変で維持される', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS);

      const updated = await service.update({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: '  YYYY年4月〜6月（第1四半期） ',
      });
      expect(updated).toEqual({
        quarterCode: '1Q',
        halfYearType: '上期',
        periodLabel: 'YYYY年4月〜6月（第1四半期）',
      });
    });

    it('整合性違反・不正期間・未登録コードへの更新を拒否する', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS.slice(0, 3));

      await expect(
        service.update({ quarterCode: '1Q', halfYearType: '下期', periodLabel: '矛盾更新' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.HALF_YEAR_MISMATCH });

      await expect(
        service.update({ quarterCode: '1Q', halfYearType: '上期', periodLabel: '   ' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.INVALID_PERIOD_LABEL });

      await expect(
        service.update({ quarterCode: '4Q', halfYearType: '下期', periodLabel: '未登録更新' }),
      ).rejects.toMatchObject({ code: QUARTER_ERROR_CODES.QUARTER_NOT_FOUND });
    });
  });

  describe('US3: delete（削除および削除後の再登録）', () => {
    it('登録済みの 4Q を削除でき、削除後に再登録できる', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS);

      await service.delete({ quarterCode: '4Q' });
      expect(await RepositoryRegistry.getQuarterRepository().findById('4Q')).toBeNull();

      const reregistered = await service.register({
        quarterCode: '4Q',
        halfYearType: '下期',
        periodLabel: '再登録4Q期間',
      });
      expect(reregistered.quarterCode).toBe('4Q');
    });

    it('未登録コードの削除は QUARTER_NOT_FOUND エラーとなる', async () => {
      await expect(service.delete({ quarterCode: '4Q' })).rejects.toMatchObject({
        code: QUARTER_ERROR_CODES.QUARTER_NOT_FOUND,
      });
    });
  });
});
