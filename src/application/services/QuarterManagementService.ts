import { QUARTER_ERROR_CODES, Quarter, QuarterDomainError } from '../../domain/models';
import type { QuarterProps } from '../../domain/models';
import type { QuarterRepository } from '../../domain/repositories';
import type {
  DeleteQuarterCommand,
  QuarterManagementUseCase,
  RegisterQuarterCommand,
  UpdateQuarterCommand,
} from '../usecases';

/**
 * S05 四半期区分マスタ管理アプリケーションサービス（Command系・単一集約調整役）
 * - 定義域・整合性制約（1Q/2Q＝上期、3Q/4Q＝下期）・PK重複検証はすべて Quarter ドメインへ委譲する
 */
export class QuarterManagementService implements QuarterManagementUseCase {
  private readonly quarterRepository: QuarterRepository;

  constructor(quarterRepository: QuarterRepository) {
    this.quarterRepository = quarterRepository;
  }

  async register(command: RegisterQuarterCommand): Promise<QuarterProps> {
    const quarter = Quarter.create({
      quarterCode: command.quarterCode,
      halfYearType: command.halfYearType,
      periodLabel: command.periodLabel,
    });

    const existing = await this.quarterRepository.findById(quarter.quarterCode);
    Quarter.validateNotDuplicate(quarter.quarterCode, existing);

    await this.quarterRepository.save(quarter);
    return quarter.toProps();
  }

  async update(command: UpdateQuarterCommand): Promise<QuarterProps> {
    const normalizedCode = command.quarterCode.trim();
    const existing = await this.quarterRepository.findById(normalizedCode);
    if (!existing) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.QUARTER_NOT_FOUND,
        `対象の四半期区分（${command.quarterCode}）が見つかりません。`,
      );
    }

    const updated = existing.withDetails(command.halfYearType, command.periodLabel);
    await this.quarterRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeleteQuarterCommand): Promise<void> {
    const normalizedCode = command.quarterCode.trim();
    const existing = await this.quarterRepository.findById(normalizedCode);
    if (!existing) {
      throw new QuarterDomainError(
        QUARTER_ERROR_CODES.QUARTER_NOT_FOUND,
        `対象の四半期区分（${command.quarterCode}）が見つかりません。`,
      );
    }

    await this.quarterRepository.delete(existing.quarterCode);
  }
}
