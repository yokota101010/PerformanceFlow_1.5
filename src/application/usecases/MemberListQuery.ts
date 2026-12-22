import type { MemberProps } from '../../domain/models';

export interface SearchMembersCriteria {
  readonly keyword?: string;
  readonly partnerId?: string;
}

/** 一覧・単一照会用の読み取りDTO（発注先名を結合済み） */
export interface MemberListItem extends MemberProps {
  readonly partnerName: string;
}

/**
 * S04 要員管理の読み込み系抽象インターフェース（Query・副作用なし）
 */
export interface MemberListQuery {
  list(criteria?: SearchMembersCriteria): Promise<readonly MemberListItem[]>;
  findById(memberId: string): Promise<MemberListItem | null>;
}
