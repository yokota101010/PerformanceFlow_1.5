import type { MemberRepository, PartnerRepository } from '../../domain/repositories';
import type { MemberListItem, MemberListQuery, SearchMembersCriteria } from '../usecases';

const UNKNOWN_PARTNER_LABEL = '（未登録の発注先）';

/**
 * S04 要員一覧・発注先名結合・検索/所属会社フィルタ クエリサービス（副作用ゼロ）
 */
export class MemberListQueryService implements MemberListQuery {
  private readonly memberRepository: MemberRepository;
  private readonly partnerRepository: PartnerRepository;

  constructor(memberRepository: MemberRepository, partnerRepository: PartnerRepository) {
    this.memberRepository = memberRepository;
    this.partnerRepository = partnerRepository;
  }

  async list(criteria?: SearchMembersCriteria): Promise<readonly MemberListItem[]> {
    const [members, partners] = await Promise.all([
      this.memberRepository.findAll(),
      this.partnerRepository.findAll(),
    ]);

    const partnerNameMap = new Map<string, string>();
    for (const partner of partners) {
      partnerNameMap.set(partner.partnerId, partner.partnerName);
    }

    const keyword = criteria?.keyword ?? '';
    const filterPartnerId = criteria?.partnerId;

    return members
      .filter((member) => {
        const partnerName = partnerNameMap.get(member.partnerId) ?? UNKNOWN_PARTNER_LABEL;
        return member.matchesCriteria(keyword, partnerName, filterPartnerId);
      })
      .map((member) => ({
        ...member.toProps(),
        partnerName: partnerNameMap.get(member.partnerId) ?? UNKNOWN_PARTNER_LABEL,
      }));
  }

  async findById(memberId: string): Promise<MemberListItem | null> {
    const member = await this.memberRepository.findById(memberId);
    if (!member) {
      return null;
    }
    const partner = await this.partnerRepository.findById(member.partnerId);
    return {
      ...member.toProps(),
      partnerName: partner ? partner.partnerName : UNKNOWN_PARTNER_LABEL,
    };
  }
}
