import { Partner } from '../../domain/models';
import type { PartnerProps } from '../../domain/models';
import type { PartnerRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ Partner リポジトリ
 * - data-model.md の Partner.partnerId 単調増加採番カウンタを保持し、削除時もカウンタを減算しない
 */
export class InMemoryPartnerRepository implements PartnerRepository {
  private readonly items = new Map<string, Partner>();
  private lastSequence = 0;

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Partner.formatPartnerId(nextSequence);
  }

  async findAll(): Promise<readonly Partner[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.partnerId.localeCompare(b.partnerId),
    );
  }

  async findById(partnerId: string): Promise<Partner | null> {
    return this.items.get(partnerId) ?? null;
  }

  async save(partner: Partner): Promise<void> {
    this.items.set(partner.partnerId, partner);
    const seq = Partner.parseSequence(partner.partnerId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
  }

  async delete(partnerId: string): Promise<void> {
    this.items.delete(partnerId);
  }

  seed(partners: readonly PartnerProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of partners) {
      const entity = Partner.create(props);
      this.items.set(entity.partnerId, entity);
      const seq = Partner.parseSequence(entity.partnerId);
      if (seq > maxSeq) {
        maxSeq = seq;
      }
    }
    this.lastSequence = Math.max(maxSeq, lastSequence ?? 0);
  }

  clear(): void {
    this.items.clear();
    this.lastSequence = 0;
  }

  getLastSequence(): number {
    return this.lastSequence;
  }
}
