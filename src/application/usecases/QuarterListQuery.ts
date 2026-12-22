import type { QuarterProps } from '../../domain/models';

export interface SearchQuartersCriteria {
  readonly keyword?: string;
}

/**
 * S05 四半期区分マスタ管理の読み込み系抽象インターフェース（Query・副作用なし）
 */
export interface QuarterListQuery {
  list(criteria?: SearchQuartersCriteria): Promise<readonly QuarterProps[]>;
  findById(quarterCode: string): Promise<QuarterProps | null>;
}
