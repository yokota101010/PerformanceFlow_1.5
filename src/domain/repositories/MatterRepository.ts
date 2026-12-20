import type { MatterProps } from '../models';

/**
 * S01 における参照専用 Matter リポジトリインターフェース（書き込み操作は持たない）
 */
export interface MatterRepository {
  /** 指定した projectId に紐づく案件が1件以上存在するかを判定する */
  existsByProjectId(projectId: string): Promise<boolean>;
  /** 指定した projectId に紐づく案件一覧を取得する（参照専用） */
  findByProjectId(projectId: string): Promise<readonly MatterProps[]>;
}
