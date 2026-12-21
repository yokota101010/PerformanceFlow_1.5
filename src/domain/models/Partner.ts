import { PARTNER_ERROR_CODES, PartnerDomainError } from './PartnerErrors';
import type { PartnerProps } from './types';

export const PARTNER_CONSTRAINTS = {
  ID_PREFIX: 'BP',
  ID_DIGITS: 3,
  ID_MIN_SEQUENCE: 1,
  ID_MAX_SEQUENCE: 999,
  ID_PATTERN: /^BP(?!000)\d{3}$/,
  NAME_MIN_LENGTH: 1,
  NAME_MAX_LENGTH: 255,
} as const;

export interface PartnerDeletionReferences {
  readonly hasMembers: boolean;
  readonly hasOrders: boolean;
}

const REFERENCE_LABELS = {
  MEMBERS: '要員',
  ORDERS: '発注',
} as const;

/**
 * 発注先集約ルートエンティティ
 * - data-model.md の Partner.partnerId / Partner.partnerName 制約および関連検証をカプセル化する
 */
export class Partner implements PartnerProps {
  readonly partnerId: string;
  readonly partnerName: string;

  constructor(props: PartnerProps) {
    Partner.validatePartnerId(props.partnerId);
    const normalizedName = Partner.validateAndNormalizeName(props.partnerName);

    this.partnerId = props.partnerId;
    this.partnerName = normalizedName;
  }

  static create(props: PartnerProps): Partner {
    return new Partner(props);
  }

  static validatePartnerId(partnerId: string): void {
    if (!PARTNER_CONSTRAINTS.ID_PATTERN.test(partnerId)) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.INVALID_PARTNER_ID,
        `発注先IDは BP001〜BP999 の形式で指定してください（指定値: "${partnerId}"）。`,
      );
    }
  }

  static normalizeName(name: string): string {
    return name.trim();
  }

  static validateAndNormalizeName(name: string): string {
    const normalized = Partner.normalizeName(name);
    if (normalized.length < PARTNER_CONSTRAINTS.NAME_MIN_LENGTH) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.INVALID_PARTNER_NAME,
        '発注先名を入力してください。',
      );
    }
    if (normalized.length > PARTNER_CONSTRAINTS.NAME_MAX_LENGTH) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.INVALID_PARTNER_NAME,
        `発注先名は${PARTNER_CONSTRAINTS.NAME_MAX_LENGTH}文字以内で入力してください。`,
      );
    }
    return normalized;
  }

  /**
   * 発注先名の一意制約（UQ1）検証
   * - 前後空白トリミング後の完全一致（英字大小・全半角区別）で判定
   * - 更新時は excludePartnerId により自身を除外する
   */
  static validateUniqueName(
    candidateName: string,
    existingPartners: readonly PartnerProps[],
    excludePartnerId?: string,
  ): void {
    const normalizedCandidate = Partner.validateAndNormalizeName(candidateName);
    const hasDuplicate = existingPartners.some(
      (existing) =>
        existing.partnerId !== excludePartnerId &&
        Partner.normalizeName(existing.partnerName) === normalizedCandidate,
    );

    if (hasDuplicate) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.DUPLICATE_PARTNER_NAME,
        `同じ発注先名「${normalizedCandidate}」が既に登録されています。`,
      );
    }
  }

  /**
   * 単調増加連番（1〜999）から BPnnn 形式の発注先IDを生成する
   */
  static formatPartnerId(sequence: number): string {
    if (!Number.isInteger(sequence) || sequence < PARTNER_CONSTRAINTS.ID_MIN_SEQUENCE) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.INVALID_PARTNER_ID,
        `不正な発注先連番です（指定値: ${sequence}）。`,
      );
    }
    if (sequence > PARTNER_CONSTRAINTS.ID_MAX_SEQUENCE) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.PARTNER_ID_EXHAUSTED,
        `発注先IDの採番上限（${PARTNER_CONSTRAINTS.ID_PREFIX}${PARTNER_CONSTRAINTS.ID_MAX_SEQUENCE}）に達しました。`,
      );
    }
    return `${PARTNER_CONSTRAINTS.ID_PREFIX}${String(sequence).padStart(PARTNER_CONSTRAINTS.ID_DIGITS, '0')}`;
  }

  /**
   * BPnnn 形式の発注先IDから連番数値を抽出する
   */
  static parseSequence(partnerId: string): number {
    Partner.validatePartnerId(partnerId);
    return Number.parseInt(partnerId.slice(PARTNER_CONSTRAINTS.ID_PREFIX.length), 10);
  }

  /**
   * 複数集約にまたがる削除可否検証（参照整合性ルール）
   * - 要員・発注のうち、該当する参照先をすべて明示して削除を拒否する
   */
  static validateDeletable(references: PartnerDeletionReferences, partnerId: string): void {
    const blockingTargets: string[] = [];
    if (references.hasMembers) {
      blockingTargets.push(REFERENCE_LABELS.MEMBERS);
    }
    if (references.hasOrders) {
      blockingTargets.push(REFERENCE_LABELS.ORDERS);
    }
    if (blockingTargets.length > 0) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.PARTNER_HAS_RELATED_RECORDS,
        `発注先 ${partnerId} には ${blockingTargets.join('・')} が紐づいているため削除できません。`,
      );
    }
  }

  /**
   * 発注先IDを不変のまま維持し、新しい発注先名を持つ不変インスタンスを返す
   */
  withPartnerName(newName: string): Partner {
    return new Partner({
      partnerId: this.partnerId,
      partnerName: newName,
    });
  }

  /**
   * キーワード（前後空白トリム後の文字列部分一致・大小/全半角区別）に一致するかを判定する
   */
  matchesKeyword(keyword: string): boolean {
    const normalized = keyword.trim();
    if (normalized.length === 0) {
      return true;
    }
    return this.partnerId.includes(normalized) || this.partnerName.includes(normalized);
  }

  toProps(): PartnerProps {
    return {
      partnerId: this.partnerId,
      partnerName: this.partnerName,
    };
  }
}
