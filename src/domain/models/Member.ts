import { MEMBER_ERROR_CODES, MemberDomainError } from './MemberErrors';
import type { MemberProps, PartnerProps } from './types';

export const MEMBER_CONSTRAINTS = {
  ID_PREFIX: 'MEM',
  ID_DIGITS: 3,
  ID_MIN_SEQUENCE: 1,
  ID_MAX_SEQUENCE: 999,
  ID_PATTERN: /^MEM(?!000)\d{3}$/,
  PARTNER_ID_PATTERN: /^BP(?!000)\d{3}$/,
  NAME_MIN_LENGTH: 1,
  NAME_MAX_LENGTH: 255,
} as const;

export interface MemberDeletionReferences {
  readonly hasMonthlyRates: boolean;
  readonly hasOrderDetails: boolean;
}

const REFERENCE_LABELS = {
  MONTHLY_RATES: '要員別月単価',
  ORDER_DETAILS: '注文明細',
} as const;

/**
 * 要員集約ルートエンティティ
 * - data-model.md の Member.memberId / Member.partnerId / Member.memberName 制約および関連検証をカプセル化する
 * - 登録後は memberId・partnerId ともに不変（Option C）とし、氏名のみ更新可能とする
 */
export class Member implements MemberProps {
  readonly memberId: string;
  readonly partnerId: string;
  readonly memberName: string;

  constructor(props: MemberProps) {
    Member.validateMemberId(props.memberId);
    Member.validatePartnerId(props.partnerId);
    const normalizedName = Member.validateAndNormalizeName(props.memberName);

    this.memberId = props.memberId;
    this.partnerId = props.partnerId;
    this.memberName = normalizedName;
  }

  static create(props: MemberProps): Member {
    return new Member(props);
  }

  static validateMemberId(memberId: string): void {
    if (!MEMBER_CONSTRAINTS.ID_PATTERN.test(memberId)) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.INVALID_MEMBER_ID,
        `要員IDは MEM001〜MEM999 の形式で指定してください（指定値: "${memberId}"）。`,
      );
    }
  }

  static validatePartnerId(partnerId: string): void {
    if (!MEMBER_CONSTRAINTS.PARTNER_ID_PATTERN.test(partnerId)) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.INVALID_PARTNER_ID,
        `所属会社IDは BP001〜BP999 の形式で指定してください（指定値: "${partnerId}"）。`,
      );
    }
  }

  static normalizeName(name: string): string {
    return name.trim();
  }

  static validateAndNormalizeName(name: string): string {
    const normalized = Member.normalizeName(name);
    if (normalized.length < MEMBER_CONSTRAINTS.NAME_MIN_LENGTH) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.INVALID_MEMBER_NAME,
        '氏名を入力してください。',
      );
    }
    if (normalized.length > MEMBER_CONSTRAINTS.NAME_MAX_LENGTH) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.INVALID_MEMBER_NAME,
        `氏名は${MEMBER_CONSTRAINTS.NAME_MAX_LENGTH}文字以内で入力してください。`,
      );
    }
    return normalized;
  }

  /**
   * 複数集約にまたがる FK 存在検証（新規登録時の所属会社実在ルール）
   */
  static validatePartnerExists(partnerId: string, existingPartner: PartnerProps | null): void {
    Member.validatePartnerId(partnerId);
    if (!existingPartner) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.PARTNER_NOT_FOUND,
        `指定された所属会社（${partnerId}）が見つかりません。先に発注先を登録してください。`,
      );
    }
  }

  /**
   * 単調増加連番（1〜999）から MEMnnn 形式の要員IDを生成する
   */
  static formatMemberId(sequence: number): string {
    if (!Number.isInteger(sequence) || sequence < MEMBER_CONSTRAINTS.ID_MIN_SEQUENCE) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.INVALID_MEMBER_ID,
        `不正な要員連番です（指定値: ${sequence}）。`,
      );
    }
    if (sequence > MEMBER_CONSTRAINTS.ID_MAX_SEQUENCE) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.MEMBER_ID_EXHAUSTED,
        `要員IDの採番上限（${MEMBER_CONSTRAINTS.ID_PREFIX}${MEMBER_CONSTRAINTS.ID_MAX_SEQUENCE}）に達しました。`,
      );
    }
    return `${MEMBER_CONSTRAINTS.ID_PREFIX}${String(sequence).padStart(MEMBER_CONSTRAINTS.ID_DIGITS, '0')}`;
  }

  /**
   * MEMnnn 形式の要員IDから連番数値を抽出する
   */
  static parseSequence(memberId: string): number {
    Member.validateMemberId(memberId);
    return Number.parseInt(memberId.slice(MEMBER_CONSTRAINTS.ID_PREFIX.length), 10);
  }

  /**
   * 複数集約にまたがる削除可否検証（参照整合性ルール）
   * - 要員別月単価・注文明細のうち、該当する参照先をすべて明示して削除を拒否する
   */
  static validateDeletable(references: MemberDeletionReferences, memberId: string): void {
    const blockingTargets: string[] = [];
    if (references.hasMonthlyRates) {
      blockingTargets.push(REFERENCE_LABELS.MONTHLY_RATES);
    }
    if (references.hasOrderDetails) {
      blockingTargets.push(REFERENCE_LABELS.ORDER_DETAILS);
    }
    if (blockingTargets.length > 0) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.MEMBER_HAS_RELATED_RECORDS,
        `要員 ${memberId} には ${blockingTargets.join('・')} が紐づいているため削除できません。`,
      );
    }
  }

  /**
   * 要員IDおよび所属会社IDを不変のまま維持し、新しい氏名を持つ不変インスタンスを返す
   */
  withMemberName(newName: string): Member {
    return new Member({
      memberId: this.memberId,
      partnerId: this.partnerId,
      memberName: newName,
    });
  }

  /**
   * 検索キーワード（前後空白トリム後の4項目部分一致・大小/全半角区別）および所属会社IDフィルタの一致判定
   */
  matchesCriteria(keyword: string, partnerName: string, filterPartnerId?: string): boolean {
    const normalizedFilterPartnerId = filterPartnerId?.trim() ?? '';
    if (normalizedFilterPartnerId.length > 0 && this.partnerId !== normalizedFilterPartnerId) {
      return false;
    }

    const normalizedKeyword = keyword.trim();
    if (normalizedKeyword.length === 0) {
      return true;
    }
    return (
      this.memberId.includes(normalizedKeyword) ||
      this.memberName.includes(normalizedKeyword) ||
      this.partnerId.includes(normalizedKeyword) ||
      partnerName.includes(normalizedKeyword)
    );
  }

  toProps(): MemberProps {
    return {
      memberId: this.memberId,
      partnerId: this.partnerId,
      memberName: this.memberName,
    };
  }
}
