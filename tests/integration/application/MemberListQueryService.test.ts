import { beforeEach, describe, expect, it } from 'vitest';
import { MemberListQueryService } from '../../../src/application/queries/MemberListQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import {
  SEED_MEMBERS,
  SEED_MEMBER_MONTHLY_RATES,
  SEED_ORDER_DETAILS,
  SEED_PARTNERS,
} from '../../fixtures/seedData';

describe('MemberListQueryService 結合テスト', () => {
  let queryService: MemberListQueryService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    queryService = new MemberListQueryService(
      RepositoryRegistry.getMemberRepository(),
      RepositoryRegistry.getPartnerRepository(),
    );
  });

  it('初回0件状態では空配列・単一取得nullを返し、副作用を起こさない', async () => {
    expect(await queryService.list()).toEqual([]);
    expect(await queryService.findById('MEM001')).toBeNull();
    expect(RepositoryRegistry.getMemberLastSequence()).toBe(0);
  });

  it('正本 Seed Data を要員ID昇順・発注先名結合済みで一覧および単一取得できる', async () => {
    RepositoryRegistry.seedMembers(
      SEED_PARTNERS,
      SEED_MEMBERS,
      SEED_MEMBER_MONTHLY_RATES,
      SEED_ORDER_DETAILS,
    );

    const list = await queryService.list();
    expect(list).toEqual([
      { memberId: 'MEM001', partnerId: 'BP001', partnerName: 'Ａソフトウェア', memberName: '坂本龍馬' },
      { memberId: 'MEM002', partnerId: 'BP001', partnerName: 'Ａソフトウェア', memberName: '高杉晋作' },
      { memberId: 'MEM003', partnerId: 'BP002', partnerName: 'Ｂエンジニアリング', memberName: '西郷隆盛' },
      { memberId: 'MEM004', partnerId: 'BP001', partnerName: 'Ａソフトウェア', memberName: '武市半平太' },
      { memberId: 'MEM005', partnerId: 'BP001', partnerName: 'Ａソフトウェア', memberName: '岡田以蔵' },
    ]);

    expect(await queryService.findById('MEM003')).toEqual({
      memberId: 'MEM003',
      partnerId: 'BP002',
      partnerName: 'Ｂエンジニアリング',
      memberName: '西郷隆盛',
    });
    expect(await queryService.findById('MEM999')).toBeNull();
  });

  it('4項目部分一致検索（大小/全半角区別）および所属会社フィルタAND絞り込みができる', async () => {
    RepositoryRegistry.seedMembers(SEED_PARTNERS, SEED_MEMBERS);

    expect((await queryService.list({ keyword: '西郷' })).map((m) => m.memberId)).toEqual([
      'MEM003',
    ]);
    expect((await queryService.list({ keyword: 'MEM003' })).map((m) => m.memberId)).toEqual([
      'MEM003',
    ]);
    expect((await queryService.list({ keyword: 'BP002' })).map((m) => m.memberId)).toEqual([
      'MEM003',
    ]);
    expect((await queryService.list({ keyword: ' エンジニア ' })).map((m) => m.memberId)).toEqual([
      'MEM003',
    ]);
    // 大小・全半角区別
    expect(await queryService.list({ keyword: 'mem003' })).toEqual([]);
    expect(await queryService.list({ keyword: 'Aソフトウェア' })).toEqual([]);
    // 所属会社フィルタ単独・キーワードとの AND
    expect((await queryService.list({ partnerId: 'BP001' })).map((m) => m.memberId)).toEqual([
      'MEM001',
      'MEM002',
      'MEM004',
      'MEM005',
    ]);
    expect(
      (await queryService.list({ keyword: '坂本', partnerId: 'BP001' })).map((m) => m.memberId),
    ).toEqual(['MEM001']);
    expect(await queryService.list({ keyword: '坂本', partnerId: 'BP002' })).toEqual([]);
    // 存在しないキーワードは 0 件
    expect(await queryService.list({ keyword: '該当なしキーワード' })).toEqual([]);
  });

  it('参照先発注先が欠落している破損データ時もクラッシュせずフォールバック発注先名で返却する', async () => {
    RepositoryRegistry.seedMembers([], SEED_MEMBERS.slice(0, 1));

    const list = await queryService.list();
    expect(list).toEqual([
      {
        memberId: 'MEM001',
        partnerId: 'BP001',
        partnerName: '（未登録の発注先）',
        memberName: '坂本龍馬',
      },
    ]);
    expect((await queryService.findById('MEM001'))?.partnerName).toBe('（未登録の発注先）');
  });
});
