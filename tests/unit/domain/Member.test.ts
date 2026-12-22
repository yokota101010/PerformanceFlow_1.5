import { describe, expect, it } from 'vitest';
import {
  MEMBER_CONSTRAINTS,
  MEMBER_ERROR_CODES,
  Member,
  MemberDomainError,
} from '../../../src/domain/models';

describe('Member ドメインモデル', () => {
  describe('US1: 生成・定義域・氏名・FK存在検証・検索照合', () => {
    it('有効な要員ID（MEM001〜MEM999）・所属会社ID（BP001〜BP999）・氏名で不変インスタンスを生成できる', () => {
      const m1 = Member.create({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '　坂本龍馬  ',
      });
      expect(m1.memberId).toBe('MEM001');
      expect(m1.partnerId).toBe('BP001');
      expect(m1.memberName).toBe('坂本龍馬');
      expect(m1.toProps()).toEqual({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '坂本龍馬',
      });

      const minName = Member.create({
        memberId: 'MEM002',
        partnerId: 'BP001',
        memberName: 'A',
      });
      expect(minName.memberName).toBe('A');

      const maxName = 'あ'.repeat(MEMBER_CONSTRAINTS.NAME_MAX_LENGTH);
      const m999 = Member.create({
        memberId: 'MEM999',
        partnerId: 'BP999',
        memberName: maxName,
      });
      expect(m999.memberId).toBe('MEM999');
      expect(m999.partnerId).toBe('BP999');
      expect(m999.memberName).toHaveLength(255);
    });

    it.each(['MEM000', 'MEM1000', 'MEM01', 'EMP001', 'mem001', ''])(
      '不正な要員ID形式 "%s" を INVALID_MEMBER_ID で拒否する',
      (invalidId) => {
        expect(() =>
          Member.create({ memberId: invalidId, partnerId: 'BP001', memberName: '坂本龍馬' }),
        ).toThrow(MemberDomainError);
        try {
          Member.create({ memberId: invalidId, partnerId: 'BP001', memberName: '坂本龍馬' });
        } catch (error) {
          expect(error).toBeInstanceOf(MemberDomainError);
          expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.INVALID_MEMBER_ID);
        }
      },
    );

    it.each(['BP000', 'BP1000', 'BP01', 'PJ001', 'bp001', ''])(
      '不正な所属会社ID形式 "%s" を INVALID_PARTNER_ID で拒否する',
      (invalidPartnerId) => {
        try {
          Member.create({
            memberId: 'MEM001',
            partnerId: invalidPartnerId,
            memberName: '坂本龍馬',
          });
          expect.fail('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(MemberDomainError);
          expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.INVALID_PARTNER_ID);
        }
      },
    );

    it('空文字・空白のみ・256文字以上の氏名を INVALID_MEMBER_NAME で拒否する', () => {
      for (const invalidName of ['', '   ', '　　', 'あ'.repeat(256)]) {
        try {
          Member.create({
            memberId: 'MEM001',
            partnerId: 'BP001',
            memberName: invalidName,
          });
          expect.fail('例外が送出されるべき');
        } catch (error) {
          expect(error).toBeInstanceOf(MemberDomainError);
          expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.INVALID_MEMBER_NAME);
        }
      }
    });

    it('validatePartnerExists は所属会社が存在すれば通過し、不在なら PARTNER_NOT_FOUND を送出する', () => {
      expect(() =>
        Member.validatePartnerExists('BP001', {
          partnerId: 'BP001',
          partnerName: 'Ａソフトウェア',
        }),
      ).not.toThrow();

      try {
        Member.validatePartnerExists('BP999', null);
        expect.fail('例外が送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(MemberDomainError);
        expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.PARTNER_NOT_FOUND);
      }

      try {
        Member.validatePartnerExists('BAD', null);
        expect.fail('例外が送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(MemberDomainError);
        expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.INVALID_PARTNER_ID);
      }
    });

    it('formatMemberId と parseSequence が 1〜999 の境界と上限超過を正しく扱う', () => {
      expect(Member.formatMemberId(1)).toBe('MEM001');
      expect(Member.formatMemberId(999)).toBe('MEM999');
      expect(Member.parseSequence('MEM001')).toBe(1);
      expect(Member.parseSequence('MEM999')).toBe(999);

      expect(() => Member.formatMemberId(0)).toThrow(MemberDomainError);
      expect(() => Member.formatMemberId(1.5)).toThrow(MemberDomainError);
      try {
        Member.formatMemberId(1000);
        expect.fail('上限超過エラーが必要');
      } catch (error) {
        expect(error).toBeInstanceOf(MemberDomainError);
        expect((error as MemberDomainError).code).toBe(MEMBER_ERROR_CODES.MEMBER_ID_EXHAUSTED);
      }
    });

    it('matchesCriteria は4項目部分一致（大小・全半角区別）と所属会社フィルタAND判定を行う', () => {
      const member = Member.create({
        memberId: 'MEM003',
        partnerId: 'BP002',
        memberName: '西郷隆盛',
      });
      const partnerName = 'Ｂエンジニアリング';

      expect(member.matchesCriteria('', partnerName)).toBe(true);
      expect(member.matchesCriteria('  ', partnerName)).toBe(true);
      expect(member.matchesCriteria('MEM003', partnerName)).toBe(true);
      expect(member.matchesCriteria('西郷', partnerName)).toBe(true);
      expect(member.matchesCriteria('BP002', partnerName)).toBe(true);
      expect(member.matchesCriteria('エンジニア', partnerName)).toBe(true);
      expect(member.matchesCriteria(' Ｂエンジニア ', partnerName)).toBe(true);
      // 大文字小文字・全角半角を区別
      expect(member.matchesCriteria('mem003', partnerName)).toBe(false);
      expect(member.matchesCriteria('Bエンジニア', partnerName)).toBe(false);
      // 所属会社フィルタ
      expect(member.matchesCriteria('', partnerName, 'BP002')).toBe(true);
      expect(member.matchesCriteria('西郷', partnerName, 'BP002')).toBe(true);
      expect(member.matchesCriteria('西郷', partnerName, 'BP001')).toBe(false);
    });
  });

  describe('US2: withMemberName による不変更新（memberId・partnerId 不変）', () => {
    it('要員IDと所属会社IDを不変のまま維持し、新しい氏名を持つ新インスタンスを返す', () => {
      const original = Member.create({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '坂本龍馬',
      });
      const updated = original.withMemberName('  坂本龍馬（改訂）　');

      expect(updated).not.toBe(original);
      expect(updated.memberId).toBe('MEM001');
      expect(updated.partnerId).toBe('BP001');
      expect(updated.memberName).toBe('坂本龍馬（改訂）');
      expect(original.memberName).toBe('坂本龍馬');
    });

    it('withMemberName でも空文字や256文字以上を INVALID_MEMBER_NAME で拒否する', () => {
      const original = Member.create({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '坂本龍馬',
      });

      expect(() => original.withMemberName('   ')).toThrow(MemberDomainError);
      expect(() => original.withMemberName('a'.repeat(256))).toThrow(MemberDomainError);
    });
  });

  describe('US3: validateDeletable による2参照先すべての明示検証', () => {
    it('両方の参照が false の場合は通過する', () => {
      expect(() =>
        Member.validateDeletable({ hasMonthlyRates: false, hasOrderDetails: false }, 'MEM006'),
      ).not.toThrow();
    });

    it('要員別月単価・注文明細の両方が true の場合、双方を明示して拒否する', () => {
      try {
        Member.validateDeletable({ hasMonthlyRates: true, hasOrderDetails: true }, 'MEM001');
        expect.fail('例外が送出されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(MemberDomainError);
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員別月単価');
        expect(domainError.message).toContain('注文明細');
      }
    });

    it('要員別月単価のみ true の場合、要員別月単価のみ明示して拒否する', () => {
      try {
        Member.validateDeletable({ hasMonthlyRates: true, hasOrderDetails: false }, 'MEM001');
        expect.fail('例外が送出されるべき');
      } catch (error) {
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員別月単価');
        expect(domainError.message).not.toContain('注文明細');
      }
    });

    it('注文明細のみ true の場合、注文明細のみ明示して拒否する', () => {
      try {
        Member.validateDeletable({ hasMonthlyRates: false, hasOrderDetails: true }, 'MEM001');
        expect.fail('例外が送出されるべき');
      } catch (error) {
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('注文明細');
        expect(domainError.message).not.toContain('要員別月単価');
      }
    });
  });
});
