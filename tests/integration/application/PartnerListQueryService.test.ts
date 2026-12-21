import { beforeEach, describe, expect, it } from 'vitest';
import { PartnerListQueryService } from '../../../src/application/queries/PartnerListQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_PARTNERS } from '../../fixtures/seedData';

describe('PartnerListQueryService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  it('初期状態（0件）では空配列を返し、findById は null を返す', async () => {
    const query = new PartnerListQueryService(RepositoryRegistry.getPartnerRepository());

    expect(await query.list()).toEqual([]);
    expect(await query.findById('BP001')).toBeNull();
  });

  it('発注先ID昇順で全件取得でき、単一取得もできる', async () => {
    RepositoryRegistry.seedPartners([
      { partnerId: 'BP003', partnerName: 'Ｃシステムズ' },
      ...SEED_PARTNERS,
    ]);
    const query = new PartnerListQueryService(RepositoryRegistry.getPartnerRepository());

    const all = await query.list();
    expect(all.map((p) => p.partnerId)).toEqual(['BP001', 'BP002', 'BP003']);
    expect(await query.findById('BP001')).toEqual(SEED_PARTNERS[0]);
  });

  it('キーワードによる発注先ID・発注先名の部分一致検索と空欄復帰ができる（副作用なし）', async () => {
    RepositoryRegistry.seedPartners(SEED_PARTNERS);
    const repo = RepositoryRegistry.getPartnerRepository();
    const query = new PartnerListQueryService(repo);
    const seqBefore = RepositoryRegistry.getPartnerLastSequence();

    expect(await query.list({ keyword: ' エンジニア ' })).toEqual([SEED_PARTNERS[1]]);
    expect((await query.list({ keyword: 'BP001' })).map((p) => p.partnerId)).toEqual(['BP001']);
    expect(await query.list({ keyword: 'bp001' })).toEqual([]);
    expect(await query.list({ keyword: '該当なし' })).toEqual([]);
    expect(await query.list({ keyword: '' })).toHaveLength(2);

    expect(await repo.findAll()).toHaveLength(2);
    expect(RepositoryRegistry.getPartnerLastSequence()).toBe(seqBefore);
  });
});
