import { beforeEach, describe, expect, it } from 'vitest';
import { MemberManagementService } from '../../../src/application/services/MemberManagementService';
import { MEMBER_ERROR_CODES, MemberDomainError } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import {
  SEED_MEMBERS,
  SEED_MEMBER_MONTHLY_RATES,
  SEED_ORDER_DETAILS,
  SEED_PARTNERS,
} from '../../fixtures/seedData';

describe('MemberManagementService 結合テスト', () => {
  let service: MemberManagementService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    service = new MemberManagementService(
      RepositoryRegistry.getMemberRepository(),
      RepositoryRegistry.getPartnerRepository(),
      RepositoryRegistry.getMemberMonthlyRateRepository(),
      RepositoryRegistry.getOrderDetailRepository(),
    );
  });

  describe('US1: register（新規登録・自動採番・FK存在検証・同姓同名許容）', () => {
    it('初回0件状態から発注先が存在すれば MEM001 で新規登録できる', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS);

      const created = await service.register({
        partnerId: 'BP001',
        memberName: '  坂本龍馬  ',
      });
      expect(created).toEqual({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '坂本龍馬',
      });
    });

    it('正本 Seed Data 存在時は MEM006 が自動採番され、同姓同名も警告なしで登録できる', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );

      const m6 = await service.register({ partnerId: 'BP002', memberName: '大久保利通' });
      expect(m6).toEqual({ memberId: 'MEM006', partnerId: 'BP002', memberName: '大久保利通' });

      // 同一所属会社での同姓同名
      const m7 = await service.register({ partnerId: 'BP001', memberName: '坂本龍馬' });
      expect(m7).toEqual({ memberId: 'MEM007', partnerId: 'BP001', memberName: '坂本龍馬' });

      // 異所属会社での同姓同名
      const m8 = await service.register({ partnerId: 'BP002', memberName: '坂本龍馬' });
      expect(m8).toEqual({ memberId: 'MEM008', partnerId: 'BP002', memberName: '坂本龍馬' });
    });

    it('存在しない所属会社IDや不正入力時はエラーで拒否し、連番を消費しない', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS);

      await expect(
        service.register({ partnerId: 'BP999', memberName: '大久保利通' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.PARTNER_NOT_FOUND });

      await expect(
        service.register({ partnerId: '', memberName: '大久保利通' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.INVALID_PARTNER_ID });

      await expect(
        service.register({ partnerId: 'BP001', memberName: '   ' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.INVALID_MEMBER_NAME });

      await expect(
        service.register({ partnerId: 'BP001', memberName: 'あ'.repeat(256) }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.INVALID_MEMBER_NAME });

      // 連番は消費されておらず次は MEM001
      const valid = await service.register({ partnerId: 'BP001', memberName: '正常登録' });
      expect(valid.memberId).toBe('MEM001');
    });

    it('採番上限（MEM999）超過時に MEMBER_ID_EXHAUSTED エラーを送出する', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        [{ memberId: 'MEM999', partnerId: 'BP001', memberName: '上限要員' }],
        [],
        [],
        999,
      );

      await expect(
        service.register({ partnerId: 'BP001', memberName: '超過要員' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.MEMBER_ID_EXHAUSTED });
    });
  });

  describe('US2: update（氏名更新・memberId および partnerId 不変）', () => {
    it('要員ID・所属会社IDを維持したまま氏名を更新でき、他要員と同姓同名も許容される', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );

      const updated = await service.update({
        memberId: 'MEM001',
        memberName: '  坂本龍馬（改訂） ',
      });
      expect(updated).toEqual({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '坂本龍馬（改訂）',
      });

      const sameName = await service.update({
        memberId: 'MEM001',
        memberName: '高杉晋作',
      });
      expect(sameName).toEqual({
        memberId: 'MEM001',
        partnerId: 'BP001',
        memberName: '高杉晋作',
      });
    });

    it('不正な氏名や存在しない要員IDでの更新を拒否する', async () => {
      RepositoryRegistry.seedMembers(SEED_PARTNERS, SEED_MEMBERS);

      await expect(
        service.update({ memberId: 'MEM001', memberName: '   ' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.INVALID_MEMBER_NAME });

      await expect(
        service.update({ memberId: 'MEM001', memberName: 'あ'.repeat(256) }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.INVALID_MEMBER_NAME });

      await expect(
        service.update({ memberId: 'MEM999', memberName: '不在要員' }),
      ).rejects.toMatchObject({ code: MEMBER_ERROR_CODES.MEMBER_NOT_FOUND });
    });
  });

  describe('US3: delete（2参照先チェック付き削除・単調増加採番維持）', () => {
    it('正本 Seed Data の MEM001 は要員別月単価・注文明細の双方を明示して削除拒否される', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );

      try {
        await service.delete({ memberId: 'MEM001' });
        expect.fail('削除拒否されるべき');
      } catch (error) {
        expect(error).toBeInstanceOf(MemberDomainError);
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員別月単価');
        expect(domainError.message).toContain('注文明細');
      }
      expect(await RepositoryRegistry.getMemberRepository().findById('MEM001')).not.toBeNull();
    });

    it('要員別月単価のみ・注文明細のみ紐づく場合は該当参照先のみ明示して削除拒否される', async () => {
      // 単価履歴のみ
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS.slice(0, 1),
        SEED_MEMBER_MONTHLY_RATES.slice(0, 1),
        [],
      );
      try {
        await service.delete({ memberId: 'MEM001' });
        expect.fail('削除拒否されるべき');
      } catch (error) {
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員別月単価');
        expect(domainError.message).not.toContain('注文明細');
      }

      // 注文明細のみ
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS.slice(0, 1),
        [],
        SEED_ORDER_DETAILS.slice(0, 1),
      );
      try {
        await service.delete({ memberId: 'MEM001' });
        expect.fail('削除拒否されるべき');
      } catch (error) {
        const domainError = error as MemberDomainError;
        expect(domainError.code).toBe(MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('注文明細');
        expect(domainError.message).not.toContain('要員別月単価');
      }
    });

    it('両方0件の未使用要員を削除でき、次の新規登録は削除済み番号を再利用せず単調増加する', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );

      const m6 = await service.register({ partnerId: 'BP002', memberName: '大久保利通' });
      expect(m6.memberId).toBe('MEM006');

      await service.delete({ memberId: 'MEM006' });
      expect(await RepositoryRegistry.getMemberRepository().findById('MEM006')).toBeNull();

      const m7 = await service.register({ partnerId: 'BP001', memberName: '木戸孝允' });
      expect(m7.memberId).toBe('MEM007');
    });

    it('存在しない要員IDの削除は MEMBER_NOT_FOUND エラーとなる', async () => {
      await expect(service.delete({ memberId: 'MEM999' })).rejects.toMatchObject({
        code: MEMBER_ERROR_CODES.MEMBER_NOT_FOUND,
      });
    });
  });
});
