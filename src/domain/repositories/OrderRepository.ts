import type { OrderProps } from '../models';

/**
 * S03 における参照専用 Order リポジトリインターフェース（書き込み操作は持たない）
 */
export interface OrderRepository {
  /** 指定した partnerId（発注先ID）に紐づく発注が1件以上存在するかを判定する */
  existsByPartnerId(partnerId: string): Promise<boolean>;
  /** 指定した partnerId（発注先ID）に紐づく発注一覧を取得する（参照専用） */
  findByPartnerId(partnerId: string): Promise<readonly OrderProps[]>;
}
