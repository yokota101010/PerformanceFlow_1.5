import { describe, expect, it } from 'vitest';
import {
  PARTNER_CONSTRAINTS,
  PARTNER_ERROR_CODES,
  Partner,
  PartnerDomainError,
} from '../../../src/domain/models';
import { SEED_PARTNERS } from '../../fixtures/seedData';

describe('Partner ドメインモデル', () => {
  describe('US1: 生成・単項目検証・UQ1重複判定・採番フォーマット・検索判定', () => {
    it('有効な発注先IDと発注先名で生成でき、前後空白がトリミングされる', () => {
      const partner = Partner.create({
        partnerId: 'BP001',
        partnerName: '　 Ａソフトウェア 　',
      });

      expect(partner.partnerId).toBe('BP001');
      expect(partner.partnerName).toBe('Ａソフトウェア');
      expect(partner.toProps()).toEqual({
        partnerId: 'BP001',
        partnerName: 'Ａソフトウェア',
      });
    });

    it('発注先IDの境界値（BP001・BP999）を受理し、不正形式を拒否する', () => {
      expect(Partner.create({ partnerId: 'BP001', partnerName: 'A' }).partnerId).toBe('BP001');
      expect(Partner.create({ partnerId: 'BP999', partnerName: 'A' }).partnerId).toBe('BP999');

      for (const invalidId of ['BP000', 'BP1000', 'BP01', 'PJ001', 'bp001', '']) {
        try {
          Partner.create({ partnerId: invalidId, partnerName: '有効名' });
          expect.unreachable('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(PartnerDomainError);
          expect((error as PartnerDomainError).code).toBe(PARTNER_ERROR_CODES.INVALID_PARTNER_ID);
        }
      }
    });

    it('発注先名の文字数境界（1文字・255文字は有効、0文字・空白のみ・256文字はエラー）を検証する', () => {
      const minName = '社';
      const maxName = '社'.repeat(PARTNER_CONSTRAINTS.NAME_MAX_LENGTH);
      const overName = '社'.repeat(PARTNER_CONSTRAINTS.NAME_MAX_LENGTH + 1);

      expect(Partner.create({ partnerId: 'BP001', partnerName: minName }).partnerName).toBe(
        minName,
      );
      expect(Partner.create({ partnerId: 'BP002', partnerName: maxName }).partnerName).toBe(
        maxName,
      );

      for (const invalidName of ['', '   ', '　　', overName]) {
        try {
          Partner.create({ partnerId: 'BP003', partnerName: invalidName });
          expect.unreachable('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(PartnerDomainError);
          expect((error as PartnerDomainError).code).toBe(PARTNER_ERROR_CODES.INVALID_PARTNER_NAME);
        }
      }
    });

    it('formatPartnerId と parseSequence で連番変換および上限超過エラーを検証する', () => {
      expect(Partner.formatPartnerId(1)).toBe('BP001');
      expect(Partner.formatPartnerId(999)).toBe('BP999');
      expect(Partner.parseSequence('BP042')).toBe(42);

      expect(() => Partner.formatPartnerId(0)).toThrow(PartnerDomainError);
      expect(() => Partner.formatPartnerId(1.5)).toThrow(PartnerDomainError);
      try {
        Partner.formatPartnerId(1000);
        expect.unreachable('上限エラーが送出されるべき');
      } catch (error) {
        expect((error as PartnerDomainError).code).toBe(PARTNER_ERROR_CODES.PARTNER_ID_EXHAUSTED);
      }
    });

    it('UQ1: トリミング後の完全一致で重複を拒否し、全角・半角や大文字・小文字の違いは別名称として許可する', () => {
      expect(() => Partner.validateUniqueName('  Ａソフトウェア  ', SEED_PARTNERS)).toThrow(
        PartnerDomainError,
      );

      // 全角 Ａ と半角 A / 小文字 a は別名称
      expect(() => Partner.validateUniqueName('Aソフトウェア', SEED_PARTNERS)).not.toThrow();
      expect(() => Partner.validateUniqueName('aソフトウェア', SEED_PARTNERS)).not.toThrow();
    });

    it('matchesKeyword で前後空白トリム後のID・名称部分一致（大小・全半角区別）を判定する', () => {
      const partner = Partner.create(SEED_PARTNERS[1]!);

      expect(partner.matchesKeyword('')).toBe(true);
      expect(partner.matchesKeyword('   ')).toBe(true);
      expect(partner.matchesKeyword(' エンジニア ')).toBe(true);
      expect(partner.matchesKeyword('BP002')).toBe(true);
      expect(partner.matchesKeyword('bp002')).toBe(false);
      expect(partner.matchesKeyword('Bエンジニアリング')).toBe(false);
    });
  });

  describe('US2: withPartnerName・更新時一意検証（自身除外）', () => {
    it('発注先IDを不変のまま新しい発注先名の別インスタンスを生成する', () => {
      const original = Partner.create(SEED_PARTNERS[0]!);
      const updated = original.withPartnerName('  株式会社Ａソフトウェア  ');

      expect(updated).not.toBe(original);
      expect(updated.partnerId).toBe('BP001');
      expect(updated.partnerName).toBe('株式会社Ａソフトウェア');
      expect(original.partnerName).toBe('Ａソフトウェア');
    });

    it('更新時の一意検証では自分自身の名称を重複とみなさず、他発注先との重複のみ拒否する', () => {
      expect(() =>
        Partner.validateUniqueName('Ａソフトウェア', SEED_PARTNERS, 'BP001'),
      ).not.toThrow();

      expect(() =>
        Partner.validateUniqueName('Ｂエンジニアリング', SEED_PARTNERS, 'BP001'),
      ).toThrow(PartnerDomainError);
    });
  });

  describe('US3: validateDeletable（2参照先チェックと該当先の完全明示）', () => {
    it('両方 false の場合は削除を許可する', () => {
      expect(() =>
        Partner.validateDeletable({ hasMembers: false, hasOrders: false }, 'BP003'),
      ).not.toThrow();
    });

    it('両方 true の場合は要員・発注の双方を明示して拒否する', () => {
      try {
        Partner.validateDeletable({ hasMembers: true, hasOrders: true }, 'BP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        const domainError = error as PartnerDomainError;
        expect(domainError.code).toBe(PARTNER_ERROR_CODES.PARTNER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員');
        expect(domainError.message).toContain('発注');
      }
    });

    it('要員のみ true の場合は要員のみ、発注のみ true の場合は発注のみ明示する', () => {
      try {
        Partner.validateDeletable({ hasMembers: true, hasOrders: false }, 'BP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        const msg = (error as PartnerDomainError).message;
        expect(msg).toContain('要員');
        expect(msg).not.toContain('発注が紐づいて');
        expect(msg).not.toContain('・発注');
      }

      try {
        Partner.validateDeletable({ hasMembers: false, hasOrders: true }, 'BP001');
        expect.unreachable('例外が送出されるべき');
      } catch (error) {
        const msg = (error as PartnerDomainError).message;
        expect(msg).not.toContain('要員');
        expect(msg).toContain('発注');
      }
    });
  });
});
