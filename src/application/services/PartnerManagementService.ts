import { PARTNER_ERROR_CODES, Partner, PartnerDomainError } from '../../domain/models';
import type { PartnerProps } from '../../domain/models';
import type { MemberRepository, OrderRepository, PartnerRepository } from '../../domain/repositories';
import type {
  DeletePartnerCommand,
  PartnerManagementUseCase,
  RegisterPartnerCommand,
  UpdatePartnerCommand,
} from '../usecases';

/**
 * S03 発注先管理アプリケーションサービス（Command系・単一集約調整役）
 * - UQ1 一意検証および 2 参照先（要員・発注）削除検証はすべて Partner ドメインへ委譲する
 */
export class PartnerManagementService implements PartnerManagementUseCase {
  private readonly partnerRepository: PartnerRepository;
  private readonly memberRepository: MemberRepository;
  private readonly orderRepository: OrderRepository;

  constructor(
    partnerRepository: PartnerRepository,
    memberRepository: MemberRepository,
    orderRepository: OrderRepository,
  ) {
    this.partnerRepository = partnerRepository;
    this.memberRepository = memberRepository;
    this.orderRepository = orderRepository;
  }

  async register(command: RegisterPartnerCommand): Promise<PartnerProps> {
    const existingPartners = await this.partnerRepository.findAll();
    Partner.validateUniqueName(command.partnerName, existingPartners);

    const nextId = await this.partnerRepository.nextIdentity();
    const partner = Partner.create({
      partnerId: nextId,
      partnerName: command.partnerName,
    });

    await this.partnerRepository.save(partner);
    return partner.toProps();
  }

  async update(command: UpdatePartnerCommand): Promise<PartnerProps> {
    const existing = await this.partnerRepository.findById(command.partnerId);
    if (!existing) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.PARTNER_NOT_FOUND,
        `対象の発注先（${command.partnerId}）が見つかりません。`,
      );
    }

    const allPartners = await this.partnerRepository.findAll();
    Partner.validateUniqueName(command.partnerName, allPartners, existing.partnerId);

    const updated = existing.withPartnerName(command.partnerName);
    await this.partnerRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeletePartnerCommand): Promise<void> {
    const existing = await this.partnerRepository.findById(command.partnerId);
    if (!existing) {
      throw new PartnerDomainError(
        PARTNER_ERROR_CODES.PARTNER_NOT_FOUND,
        `対象の発注先（${command.partnerId}）が見つかりません。`,
      );
    }

    const [hasMembers, hasOrders] = await Promise.all([
      this.memberRepository.existsByPartnerId(existing.partnerId),
      this.orderRepository.existsByPartnerId(existing.partnerId),
    ]);
    Partner.validateDeletable({ hasMembers, hasOrders }, existing.partnerId);

    await this.partnerRepository.delete(existing.partnerId);
  }
}
