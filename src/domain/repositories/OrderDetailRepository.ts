import type { OrderDetailProps } from '../models';

/**
 * S04 における参照専用 OrderDetail リポジトリインターフェース（書き込み操作は持たない）
 */
export interface OrderDetailRepository {
  /** 指定した memberId（要員ID）に紐づく注文明細が1件以上存在するかを判定する */
  existsByMemberId(memberId: string): Promise<boolean>;
  /** 指定した memberId（要員ID）に紐づく注文明細一覧を取得する（参照専用） */
  findByMemberId(memberId: string): Promise<readonly OrderDetailProps[]>;
}
