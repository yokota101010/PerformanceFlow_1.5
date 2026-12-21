import type { Partner } from '../models';

/**
 * 発注先集約リポジトリインターフェース
 */
export interface PartnerRepository {
  /** 規約 BP001〜BP999 に従う単調増加の次期発注先IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全発注先を partnerId 昇順で取得する */
  findAll(): Promise<readonly Partner[]>;
  /** 指定した partnerId の発注先を取得する（存在しない場合は null） */
  findById(partnerId: string): Promise<Partner | null>;
  /** 発注先を新規保存または上書き保存する（単一集約） */
  save(partner: Partner): Promise<void>;
  /** 指定した partnerId の発注先を削除する（採番カウンタは減算しない） */
  delete(partnerId: string): Promise<void>;
}
