/**
 * S04 (004-member-management): インターフェース契約仕様
 *
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

export interface MemberProps {
  readonly memberId: string;
  readonly partnerId: string;
  readonly memberName: string;
}

/** 実装時の具象エンティティ `Member`（`implements MemberProps`）の振る舞い契約 */
export interface MemberEntityContract extends MemberProps {
  /** 氏名のみを更新した新しい不変インスタンスを返す（memberId / partnerId は完全不変） */
  withMemberName(newName: string): MemberEntityContract;
  /** キーワード部分一致（4項目）および所属会社IDフィルタの一致判定 */
  matchesCriteria(keyword: string, partnerName: string, filterPartnerId?: string): boolean;
  toProps(): MemberProps;
}

/** 参照専用: 要員別月単価（独立属性のみ・論理従属 effectiveEndDate は除外） */
export interface MemberMonthlyRateProps {
  readonly memberId: string;
  readonly startMonth: string;
  readonly monthlyRate: number;
}

/** 参照専用: 注文明細（独立属性のみ・論理従属項目は除外） */
export interface OrderDetailProps {
  readonly orderId: string;
  readonly memberId: string;
  readonly orderManMonths: number;
}

export interface MemberDeletionReferences {
  readonly hasMonthlyRates: boolean;
  readonly hasOrderDetails: boolean;
}

export const MEMBER_ERROR_CODES = {
  INVALID_MEMBER_ID: 'INVALID_MEMBER_ID',
  INVALID_PARTNER_ID: 'INVALID_PARTNER_ID',
  INVALID_MEMBER_NAME: 'INVALID_MEMBER_NAME',
  PARTNER_NOT_FOUND: 'PARTNER_NOT_FOUND',
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  MEMBER_HAS_RELATED_RECORDS: 'MEMBER_HAS_RELATED_RECORDS',
  MEMBER_ID_EXHAUSTED: 'MEMBER_ID_EXHAUSTED',
} as const;

export type MemberErrorCode =
  (typeof MEMBER_ERROR_CODES)[keyof typeof MEMBER_ERROR_CODES];

export interface MemberDomainErrorContract extends Error {
  readonly code: MemberErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

/** S03 の参照専用契約を後方互換維持しつつ、S04 の完全 CRUD 契約へ拡張 */
export interface MemberRepository {
  /** 規約 MEM001〜MEM999 に従う単調増加の次期要員IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全要員を memberId 昇順で取得する（実装時は具象 Member クラスを返却） */
  findAll(): Promise<readonly MemberEntityContract[]>;
  /** 指定した memberId の要員を取得する（存在しない場合は null） */
  findById(memberId: string): Promise<MemberEntityContract | null>;
  /** 要員を新規保存または上書き保存する（単一集約） */
  save(member: MemberEntityContract): Promise<void>;
  /** 指定した memberId の要員を削除する（採番カウンタは減算しない） */
  delete(memberId: string): Promise<void>;
  /** [S03 互換] 指定した partnerId（所属会社ID）に紐づく要員が1件以上存在するかを判定する */
  existsByPartnerId(partnerId: string): Promise<boolean>;
  /** [S03 互換] 指定した partnerId（所属会社ID）に紐づく要員一覧を取得する */
  findByPartnerId(partnerId: string): Promise<readonly MemberProps[]>;
}

/** S04 における参照専用 MemberMonthlyRate リポジトリ契約 */
export interface MemberMonthlyRateRepository {
  existsByMemberId(memberId: string): Promise<boolean>;
  findByMemberId(memberId: string): Promise<readonly MemberMonthlyRateProps[]>;
}

/** S04 における参照専用 OrderDetail リポジトリ契約 */
export interface OrderDetailRepository {
  existsByMemberId(memberId: string): Promise<boolean>;
  findByMemberId(memberId: string): Promise<readonly OrderDetailProps[]>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

export interface RegisterMemberCommand {
  readonly partnerId: string;
  readonly memberName: string;
}

/** Option C 準拠: 更新対象は memberName のみ（partnerId は登録後不変） */
export interface UpdateMemberCommand {
  readonly memberId: string;
  readonly memberName: string;
}

export interface DeleteMemberCommand {
  readonly memberId: string;
}

export interface SearchMembersCriteria {
  readonly keyword?: string;
  readonly partnerId?: string;
}

/** 一覧・単一照会用の読み取りDTO（発注先名を結合済み） */
export interface MemberListItem extends MemberProps {
  readonly partnerName: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface MemberManagementUseCase {
  register(command: RegisterMemberCommand): Promise<MemberProps>;
  update(command: UpdateMemberCommand): Promise<MemberProps>;
  delete(command: DeleteMemberCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface MemberListQuery {
  list(criteria?: SearchMembersCriteria): Promise<readonly MemberListItem[]>;
  findById(memberId: string): Promise<MemberListItem | null>;
}
