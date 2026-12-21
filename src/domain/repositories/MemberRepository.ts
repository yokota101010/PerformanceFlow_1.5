import type { MemberProps } from '../models';

/**
 * S03 における参照専用 Member リポジトリインターフェース（書き込み操作は持たない）
 */
export interface MemberRepository {
  /** 指定した partnerId（所属会社ID）に紐づく要員が1件以上存在するかを判定する */
  existsByPartnerId(partnerId: string): Promise<boolean>;
  /** 指定した partnerId（所属会社ID）に紐づく要員一覧を取得する（参照専用） */
  findByPartnerId(partnerId: string): Promise<readonly MemberProps[]>;
}
