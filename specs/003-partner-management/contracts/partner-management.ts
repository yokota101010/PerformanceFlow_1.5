/**
 * S03 (003-partner-management): インターフェース契約仕様
 *
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

export interface PartnerProps {
  readonly partnerId: string;
  readonly partnerName: string;
}

/** 実装時の具象エンティティ `Partner`（`implements PartnerProps`）の振る舞い契約 */
export interface PartnerEntityContract extends PartnerProps {
  withPartnerName(newName: string): PartnerEntityContract;
  matchesKeyword(keyword: string): boolean;
  toProps(): PartnerProps;
}

export interface MemberProps {
  readonly memberId: string;
  readonly partnerId: string;
  readonly memberName: string;
}

export interface OrderProps {
  readonly orderId: string;
  readonly contractId: string;
  readonly partnerId: string;
  readonly yearMonth: string;
}

export interface PartnerDeletionReferences {
  readonly hasMembers: boolean;
  readonly hasOrders: boolean;
}

export const PARTNER_ERROR_CODES = {
  INVALID_PARTNER_ID: 'INVALID_PARTNER_ID',
  INVALID_PARTNER_NAME: 'INVALID_PARTNER_NAME',
  DUPLICATE_PARTNER_NAME: 'DUPLICATE_PARTNER_NAME',
  PARTNER_NOT_FOUND: 'PARTNER_NOT_FOUND',
  PARTNER_HAS_RELATED_RECORDS: 'PARTNER_HAS_RELATED_RECORDS',
  PARTNER_ID_EXHAUSTED: 'PARTNER_ID_EXHAUSTED',
} as const;

export type PartnerErrorCode =
  (typeof PARTNER_ERROR_CODES)[keyof typeof PARTNER_ERROR_CODES];

export interface PartnerDomainErrorContract extends Error {
  readonly code: PartnerErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

export interface PartnerRepository {
  /** 規約 BP001〜BP999 に従う単調増加の次期発注先IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全発注先を partnerId 昇順で取得する（実装時は具象 Partner クラスを返却） */
  findAll(): Promise<readonly PartnerEntityContract[]>;
  /** 指定した partnerId の発注先を取得する（存在しない場合は null） */
  findById(partnerId: string): Promise<PartnerEntityContract | null>;
  /** 発注先を新規保存または上書き保存する（単一集約） */
  save(partner: PartnerEntityContract): Promise<void>;
  /** 指定した partnerId の発注先を削除する（採番カウンタは減算しない） */
  delete(partnerId: string): Promise<void>;
}

/** S03 における参照専用 Member リポジトリ契約 */
export interface MemberRepository {
  existsByPartnerId(partnerId: string): Promise<boolean>;
  findByPartnerId(partnerId: string): Promise<readonly MemberProps[]>;
}

/** S03 における参照専用 Order リポジトリ契約 */
export interface OrderRepository {
  existsByPartnerId(partnerId: string): Promise<boolean>;
  findByPartnerId(partnerId: string): Promise<readonly OrderProps[]>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

export interface RegisterPartnerCommand {
  readonly partnerName: string;
}

export interface UpdatePartnerCommand {
  readonly partnerId: string;
  readonly partnerName: string;
}

export interface DeletePartnerCommand {
  readonly partnerId: string;
}

export interface SearchPartnersCriteria {
  readonly keyword?: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface PartnerManagementUseCase {
  register(command: RegisterPartnerCommand): Promise<PartnerProps>;
  update(command: UpdatePartnerCommand): Promise<PartnerProps>;
  delete(command: DeletePartnerCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface PartnerListQuery {
  list(criteria?: SearchPartnersCriteria): Promise<readonly PartnerProps[]>;
  findById(partnerId: string): Promise<PartnerProps | null>;
}
