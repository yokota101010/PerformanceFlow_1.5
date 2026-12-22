import type { Member, MemberProps } from '../models';

/**
 * 要員集約のリポジトリインターフェース（S03 参照契約を後方互換維持しつつ S04 完全 CRUD へ拡張）
 */
export interface MemberRepository {
  /** 規約 MEM001〜MEM999 に従う単調増加の次期要員IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全要員を memberId 昇順で取得する */
  findAll(): Promise<readonly Member[]>;
  /** 指定した memberId の要員を取得する（存在しない場合は null） */
  findById(memberId: string): Promise<Member | null>;
  /** 要員を新規保存または上書き保存する（単一集約） */
  save(member: Member): Promise<void>;
  /** 指定した memberId の要員を削除する（採番カウンタは減算しない） */
  delete(memberId: string): Promise<void>;
  /** [S03 互換] 指定した partnerId（所属会社ID）に紐づく要員が1件以上存在するかを判定する */
  existsByPartnerId(partnerId: string): Promise<boolean>;
  /** [S03 互換] 指定した partnerId（所属会社ID）に紐づく要員一覧を取得する */
  findByPartnerId(partnerId: string): Promise<readonly MemberProps[]>;
}
