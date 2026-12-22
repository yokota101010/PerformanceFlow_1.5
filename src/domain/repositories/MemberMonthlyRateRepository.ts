import type { MemberMonthlyRateProps } from '../models';

/**
 * S04 における参照専用 MemberMonthlyRate リポジトリインターフェース（書き込み操作は持たない）
 */
export interface MemberMonthlyRateRepository {
  /** 指定した memberId（要員ID）に紐づく要員別月単価が1件以上存在するかを判定する */
  existsByMemberId(memberId: string): Promise<boolean>;
  /** 指定した memberId（要員ID）に紐づく要員別月単価一覧を取得する（参照専用） */
  findByMemberId(memberId: string): Promise<readonly MemberMonthlyRateProps[]>;
}
