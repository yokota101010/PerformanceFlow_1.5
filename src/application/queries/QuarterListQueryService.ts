import type { QuarterProps } from '../../domain/models';
import type { QuarterRepository } from '../../domain/repositories';
import type { QuarterListQuery, SearchQuartersCriteria } from '../usecases';

/**
 * S05 四半期区分一覧・部分一致検索クエリサービス（副作用ゼロ）
 */
export class QuarterListQueryService implements QuarterListQuery {
  private readonly quarterRepository: QuarterRepository;

  constructor(quarterRepository: QuarterRepository) {
    this.quarterRepository = quarterRepository;
  }

  async list(criteria?: SearchQuartersCriteria): Promise<readonly QuarterProps[]> {
    const quarters = await this.quarterRepository.findAll();
    const keyword = criteria?.keyword ?? '';
    return quarters
      .filter((quarter) => quarter.matchesKeyword(keyword))
      .map((quarter) => quarter.toProps());
  }

  async findById(quarterCode: string): Promise<QuarterProps | null> {
    const quarter = await this.quarterRepository.findById(quarterCode.trim());
    return quarter ? quarter.toProps() : null;
  }
}
