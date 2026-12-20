import { PROJECT_ERROR_CODES, ProjectDomainError } from './ProjectErrors';
import type { ProjectProps } from './types';

export const PROJECT_CONSTRAINTS = {
  ID_PREFIX: 'PJ',
  ID_DIGITS: 3,
  ID_MIN_SEQUENCE: 1,
  ID_MAX_SEQUENCE: 999,
  ID_PATTERN: /^PJ(?!000)\d{3}$/,
  NAME_MIN_LENGTH: 1,
  NAME_MAX_LENGTH: 255,
} as const;

/**
 * プロジェクト集約ルートエンティティ
 * - data-model.md の Project.projectId / Project.projectName 制約および関連検証をカプセル化する
 */
export class Project implements ProjectProps {
  readonly projectId: string;
  readonly projectName: string;

  constructor(props: ProjectProps) {
    Project.validateProjectId(props.projectId);
    const normalizedName = Project.validateAndNormalizeName(props.projectName);

    this.projectId = props.projectId;
    this.projectName = normalizedName;
  }

  static create(props: ProjectProps): Project {
    return new Project(props);
  }

  static validateProjectId(projectId: string): void {
    if (!PROJECT_CONSTRAINTS.ID_PATTERN.test(projectId)) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.INVALID_PROJECT_ID,
        `プロジェクトIDは PJ001〜PJ999 の形式で指定してください（指定値: "${projectId}"）。`,
      );
    }
  }

  static normalizeName(name: string): string {
    return name.trim();
  }

  static validateAndNormalizeName(name: string): string {
    const normalized = Project.normalizeName(name);
    if (normalized.length < PROJECT_CONSTRAINTS.NAME_MIN_LENGTH) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.INVALID_PROJECT_NAME,
        'プロジェクト名を入力してください。',
      );
    }
    if (normalized.length > PROJECT_CONSTRAINTS.NAME_MAX_LENGTH) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.INVALID_PROJECT_NAME,
        `プロジェクト名は${PROJECT_CONSTRAINTS.NAME_MAX_LENGTH}文字以内で入力してください。`,
      );
    }
    return normalized;
  }

  /**
   * プロジェクト名の一意制約（UQ1）検証
   * - 前後空白トリミング後の完全一致（英字大小・全半角区別）で判定
   * - 更新時は excludeProjectId により自身を除外する
   */
  static validateUniqueName(
    candidateName: string,
    existingProjects: readonly ProjectProps[],
    excludeProjectId?: string,
  ): void {
    const normalizedCandidate = Project.validateAndNormalizeName(candidateName);
    const hasDuplicate = existingProjects.some(
      (existing) =>
        existing.projectId !== excludeProjectId &&
        Project.normalizeName(existing.projectName) === normalizedCandidate,
    );

    if (hasDuplicate) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.DUPLICATE_PROJECT_NAME,
        `同じプロジェクト名「${normalizedCandidate}」が既に登録されています。`,
      );
    }
  }

  /**
   * 単調増加連番（1〜999）から PJnnn 形式のプロジェクトIDを生成する
   */
  static formatProjectId(sequence: number): string {
    if (!Number.isInteger(sequence) || sequence < PROJECT_CONSTRAINTS.ID_MIN_SEQUENCE) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.INVALID_PROJECT_ID,
        `不正なプロジェクト連番です（指定値: ${sequence}）。`,
      );
    }
    if (sequence > PROJECT_CONSTRAINTS.ID_MAX_SEQUENCE) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.PROJECT_ID_EXHAUSTED,
        `プロジェクトIDの採番上限（${PROJECT_CONSTRAINTS.ID_PREFIX}${PROJECT_CONSTRAINTS.ID_MAX_SEQUENCE}）に達しました。`,
      );
    }
    return `${PROJECT_CONSTRAINTS.ID_PREFIX}${String(sequence).padStart(PROJECT_CONSTRAINTS.ID_DIGITS, '0')}`;
  }

  /**
   * PJnnn 形式のプロジェクトIDから連番数値を抽出する
   */
  static parseSequence(projectId: string): number {
    Project.validateProjectId(projectId);
    return Number.parseInt(projectId.slice(PROJECT_CONSTRAINTS.ID_PREFIX.length), 10);
  }

  /**
   * 複数集約にまたがる削除可否検証（参照整合性ルール）
   * - 配下に Matter（案件）が1件以上存在する場合は削除を拒否する
   */
  static validateDeletable(hasRelatedMatters: boolean, projectId: string): void {
    if (hasRelatedMatters) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.PROJECT_HAS_RELATED_MATTERS,
        `プロジェクト ${projectId} には紐づく案件が存在するため削除できません。`,
      );
    }
  }

  /**
   * プロジェクトIDを不変のまま維持し、新しいプロジェクト名を持つ不変インスタンスを返す
   */
  withProjectName(newName: string): Project {
    return new Project({
      projectId: this.projectId,
      projectName: newName,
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
    return this.projectId.includes(normalized) || this.projectName.includes(normalized);
  }

  toProps(): ProjectProps {
    return {
      projectId: this.projectId,
      projectName: this.projectName,
    };
  }
}
