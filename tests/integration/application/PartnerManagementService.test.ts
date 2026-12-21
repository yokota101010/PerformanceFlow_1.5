import { beforeEach, describe, expect, it } from 'vitest';
import { PartnerManagementService } from '../../../src/application/services/PartnerManagementService';
import { PARTNER_ERROR_CODES, PartnerDomainError } from '../../../src/domain/models';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_MEMBERS, SEED_ORDERS, SEED_PARTNERS } from '../../fixtures/seedData';

describe('PartnerManagementService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  function createService(): PartnerManagementService {
    return new PartnerManagementService(
      RepositoryRegistry.getPartnerRepository(),
      RepositoryRegistry.getMemberRepository(),
      RepositoryRegistry.getOrderRepository(),
    );
  }

  describe('US1: register（新規登録・UQ1検証）', () => {
    it('0件の状態から新規登録すると BP001 が自動採番される', async () => {
      const service = createService();

      const created = await service.register({ partnerName: '初回パートナー' });
      expect(created).toEqual({ partnerId: 'BP001', partnerName: '初回パートナー' });
    });

    it('正本 Seed Data 投入状態で新規登録でき、全角/半角違いの別名称も登録できる', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
      const service = createService();

      const bp3 = await service.register({ partnerName: '  Ｃシステムズ  ' });
      expect(bp3).toEqual({ partnerId: 'BP003', partnerName: 'Ｃシステムズ' });

      // 半角 A は全角 Ａ と別名称として許可
      const bp4 = await service.register({ partnerName: 'Aソフトウェア' });
      expect(bp4).toEqual({ partnerId: 'BP004', partnerName: 'Aソフトウェア' });
    });

    it('既存発注先名と重複する場合は DUPLICATE_PARTNER_NAME エラーとなり登録されない', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
      const service = createService();

      await expect(service.register({ partnerName: ' Ａソフトウェア ' })).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.DUPLICATE_PARTNER_NAME,
      });
      expect(await RepositoryRegistry.getPartnerRepository().findAll()).toHaveLength(2);
    });

    it('空文字・空白のみ・256文字以上は INVALID_PARTNER_NAME エラーとなる', async () => {
      const service = createService();

      await expect(service.register({ partnerName: '   ' })).rejects.toBeInstanceOf(
        PartnerDomainError,
      );
      await expect(service.register({ partnerName: 'あ'.repeat(256) })).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.INVALID_PARTNER_NAME,
      });
    });

    it('採番上限（BP999）超過時は PARTNER_ID_EXHAUSTED エラーとなる', async () => {
      RepositoryRegistry.seedPartners(
        [{ partnerId: 'BP999', partnerName: '上限発注先' }],
        [],
        [],
        999,
      );
      const service = createService();

      await expect(service.register({ partnerName: '超過発注先' })).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.PARTNER_ID_EXHAUSTED,
      });
    });
  });

  describe('US2: update（名称更新・UQ1自身除外）', () => {
    it('既存発注先の名称のみを更新でき、他発注先重複拒否・自身同名許容・不存在エラーを検証する', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS);
      const service = createService();

      // 他発注先と同名は拒否
      await expect(
        service.update({ partnerId: 'BP001', partnerName: 'Ｂエンジニアリング' }),
      ).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.DUPLICATE_PARTNER_NAME,
      });

      // 自分自身の現行名称は許容
      const sameName = await service.update({ partnerId: 'BP001', partnerName: 'Ａソフトウェア' });
      expect(sameName.partnerName).toBe('Ａソフトウェア');

      // 新名称へ更新成功
      const updated = await service.update({
        partnerId: 'BP001',
        partnerName: '株式会社Ａソフトウェア',
      });
      expect(updated).toEqual({ partnerId: 'BP001', partnerName: '株式会社Ａソフトウェア' });

      // 存在しない ID はエラー
      await expect(
        service.update({ partnerId: 'BP999', partnerName: '存在しない発注先' }),
      ).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.PARTNER_NOT_FOUND,
      });
    });
  });

  describe('US3: delete（2参照先チェック付き削除）', () => {
    it('正本 Seed Data の BP001 は要員・発注の双方を明示して削除拒否される', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
      const service = createService();

      try {
        await service.delete({ partnerId: 'BP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const domainError = error as PartnerDomainError;
        expect(domainError.code).toBe(PARTNER_ERROR_CODES.PARTNER_HAS_RELATED_RECORDS);
        expect(domainError.message).toContain('要員');
        expect(domainError.message).toContain('発注');
      }
      expect(await RepositoryRegistry.getPartnerRepository().findById('BP001')).not.toBeNull();
    });

    it('要員のみ紐づく場合は要員のみ、発注のみ紐づく場合は発注のみ明示して拒否される', async () => {
      const service = createService();

      RepositoryRegistry.seedPartners(
        [{ partnerId: 'BP001', partnerName: '要員のみ発注先' }],
        [{ memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' }],
        [],
      );
      try {
        await service.delete({ partnerId: 'BP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const msg = (error as PartnerDomainError).message;
        expect(msg).toContain('要員');
        expect(msg).not.toContain('・発注');
      }

      RepositoryRegistry.seedPartners(
        [{ partnerId: 'BP001', partnerName: '発注のみ発注先' }],
        [],
        [{ orderId: 'ORD001', contractId: 'CN001', partnerId: 'BP001', yearMonth: '2026-08-01' }],
      );
      try {
        await service.delete({ partnerId: 'BP001' });
        expect.unreachable('削除拒否エラーが送出されるべき');
      } catch (error) {
        const msg = (error as PartnerDomainError).message;
        expect(msg).not.toContain('要員');
        expect(msg).toContain('発注');
      }
    });

    it('関連データが0件の BP003 は削除でき、次の新規登録は BP004（単調増加）となる', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
      const service = createService();

      const bp3 = await service.register({ partnerName: '削除対象発注先' });
      expect(bp3.partnerId).toBe('BP003');

      await service.delete({ partnerId: 'BP003' });
      expect(await RepositoryRegistry.getPartnerRepository().findById('BP003')).toBeNull();

      const bp4 = await service.register({ partnerName: '削除後の次発注先' });
      expect(bp4.partnerId).toBe('BP004');
    });

    it('存在しない発注先IDの削除は PARTNER_NOT_FOUND エラーとなる', async () => {
      const service = createService();

      await expect(service.delete({ partnerId: 'BP999' })).rejects.toMatchObject({
        code: PARTNER_ERROR_CODES.PARTNER_NOT_FOUND,
      });
    });
  });
});
