import type { Quarter } from '../models';

/**
 * 四半期区分集約のリポジトリインターフェース（自然キー 1Q〜4Q、自動採番なし）
 */
export interface QuarterRepository {
  /** 登録済みの全四半期区分を 1Q → 2Q → 3Q → 4Q 昇順で取得する */
  findAll(): Promise<readonly Quarter[]>;
  /** 指定した quarterCode の四半期区分を取得する（存在しない場合は null） */
  findById(quarterCode: string): Promise<Quarter | null>;
  /** 四半期区分を新規保存または上書き保存する（単一集約） */
  save(quarter: Quarter): Promise<void>;
  /** 指定した quarterCode の四半期区分を削除する */
  delete(quarterCode: string): Promise<void>;
}
