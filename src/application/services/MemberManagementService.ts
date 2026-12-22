import { MEMBER_ERROR_CODES, Member, MemberDomainError } from '../../domain/models';
import type { MemberProps } from '../../domain/models';
import type {
  MemberMonthlyRateRepository,
  MemberRepository,
  OrderDetailRepository,
  PartnerRepository,
} from '../../domain/repositories';
import type {
  DeleteMemberCommand,
  MemberManagementUseCase,
  RegisterMemberCommand,
  UpdateMemberCommand,
} from '../usecases';

/**
 * S04 要員管理アプリケーションサービス（Command系・単一集約調整役）
 * - 新規登録時の所属会社 FK 存在検証および削除時の 2 参照先検証はすべて Member ドメインへ委譲する
 * - 登録後の memberId / partnerId は不変（Option C）とし、更新対象は memberName のみとする
 */
export class MemberManagementService implements MemberManagementUseCase {
  private readonly memberRepository: MemberRepository;
  private readonly partnerRepository: PartnerRepository;
  private readonly memberMonthlyRateRepository: MemberMonthlyRateRepository;
  private readonly orderDetailRepository: OrderDetailRepository;

  constructor(
    memberRepository: MemberRepository,
    partnerRepository: PartnerRepository,
    memberMonthlyRateRepository: MemberMonthlyRateRepository,
    orderDetailRepository: OrderDetailRepository,
  ) {
    this.memberRepository = memberRepository;
    this.partnerRepository = partnerRepository;
    this.memberMonthlyRateRepository = memberMonthlyRateRepository;
    this.orderDetailRepository = orderDetailRepository;
  }

  async register(command: RegisterMemberCommand): Promise<MemberProps> {
    // 採番前に単項目および所属会社 FK 存在を先行検証し、不正入力による連番消費を防止する
    Member.validatePartnerId(command.partnerId);
    Member.validateAndNormalizeName(command.memberName);

    const existingPartner = await this.partnerRepository.findById(command.partnerId);
    Member.validatePartnerExists(command.partnerId, existingPartner);

    const nextId = await this.memberRepository.nextIdentity();
    const member = Member.create({
      memberId: nextId,
      partnerId: command.partnerId,
      memberName: command.memberName,
    });

    await this.memberRepository.save(member);
    return member.toProps();
  }

  async update(command: UpdateMemberCommand): Promise<MemberProps> {
    const existing = await this.memberRepository.findById(command.memberId);
    if (!existing) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.MEMBER_NOT_FOUND,
        `対象の要員（${command.memberId}）が見つかりません。`,
      );
    }

    const updated = existing.withMemberName(command.memberName);
    await this.memberRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeleteMemberCommand): Promise<void> {
    const existing = await this.memberRepository.findById(command.memberId);
    if (!existing) {
      throw new MemberDomainError(
        MEMBER_ERROR_CODES.MEMBER_NOT_FOUND,
        `対象の要員（${command.memberId}）が見つかりません。`,
      );
    }

    const [hasMonthlyRates, hasOrderDetails] = await Promise.all([
      this.memberMonthlyRateRepository.existsByMemberId(existing.memberId),
      this.orderDetailRepository.existsByMemberId(existing.memberId),
    ]);
    Member.validateDeletable({ hasMonthlyRates, hasOrderDetails }, existing.memberId);

    await this.memberRepository.delete(existing.memberId);
  }
}
