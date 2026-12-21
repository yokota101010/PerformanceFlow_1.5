import type { PartnerProps } from '../../domain/models';

export interface SearchPartnersCriteria {
  readonly keyword?: string;
}

/**
 * S03 発注先一覧・検索 読み込み系クエリ抽象インターフェース（副作用なし）
 */
export interface PartnerListQuery {
  list(criteria?: SearchPartnersCriteria): Promise<readonly PartnerProps[]>;
  findById(partnerId: string): Promise<PartnerProps | null>;
}
