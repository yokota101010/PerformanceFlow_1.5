import { beforeEach, describe, expect, it } from 'vitest';
import { QuarterListQueryService } from '../../../src/application/queries/QuarterListQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_QUARTERS } from '../../fixtures/seedData';

describe('QuarterListQueryService 結合テスト', () => {
  let queryService: QuarterListQueryService;

  beforeEach(() => {
    RepositoryRegistry.useInMemory();
    queryService = new QuarterListQueryService(RepositoryRegistry.getQuarterRepository());
  });

  it('0件状態では空配列・単一取得nullを返し、副作用を起こさない', async () => {
    expect(await queryService.list()).toEqual([]);
    expect(await queryService.findById('1Q')).toBeNull();
  });

  it('正本 Seed Data を 1Q〜4Q 昇順で一覧および単一取得できる', async () => {
    RepositoryRegistry.seedQuarters([
      SEED_QUARTERS[3]!,
      SEED_QUARTERS[1]!,
      SEED_QUARTERS[0]!,
      SEED_QUARTERS[2]!,
    ]);

    const list = await queryService.list();
    expect(list).toEqual(SEED_QUARTERS);
    expect(await queryService.findById('3Q')).toEqual(SEED_QUARTERS[2]);
    expect(await queryService.findById('5Q')).toBeNull();
  });

  it('3項目部分一致検索（大小/全半角区別・前後空白トリム・検索0件）ができる', async () => {
    RepositoryRegistry.seedQuarters(SEED_QUARTERS);

    expect((await queryService.list({ keyword: '下期' })).map((q) => q.quarterCode)).toEqual([
      '3Q',
      '4Q',
    ]);
    expect((await queryService.list({ keyword: ' 3Q ' })).map((q) => q.quarterCode)).toEqual([
      '3Q',
    ]);
    expect((await queryService.list({ keyword: '10月' })).map((q) => q.quarterCode)).toEqual([
      '3Q',
    ]);
    // 大小・全半角区別
    expect(await queryService.list({ keyword: '3q' })).toEqual([]);
    expect(await queryService.list({ keyword: '３Ｑ' })).toEqual([]);
    // 空文字は全件
    expect(await queryService.list({ keyword: '   ' })).toHaveLength(4);
  });
});
