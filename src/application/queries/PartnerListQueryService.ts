import type { PartnerProps } from '../../domain/models';
import type { PartnerRepository } from '../../domain/repositories';
import type { PartnerListQuery, SearchPartnersCriteria } from '../usecases';

/**
 * S03 発注先一覧・部分一致検索クエリサービス（副作用ゼロ）
 */
export class PartnerListQueryService implements PartnerListQuery {
  private readonly partnerRepository: PartnerRepository;

  constructor(partnerRepository: PartnerRepository) {
    this.partnerRepository = partnerRepository;
  }

  async list(criteria?: SearchPartnersCriteria): Promise<readonly PartnerProps[]> {
    const partners = await this.partnerRepository.findAll();
    const keyword = criteria?.keyword ?? '';
    return partners
      .filter((partner) => partner.matchesKeyword(keyword))
      .map((partner) => partner.toProps());
  }

  async findById(partnerId: string): Promise<PartnerProps | null> {
    const partner = await this.partnerRepository.findById(partnerId);
    return partner ? partner.toProps() : null;
  }
}
