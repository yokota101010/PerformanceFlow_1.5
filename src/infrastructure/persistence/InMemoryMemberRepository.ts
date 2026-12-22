import { Member } from '../../domain/models';
import type { MemberProps } from '../../domain/models';
import type { MemberRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ Member リポジトリ
 * - S03 の参照契約（existsByPartnerId / findByPartnerId）を後方互換維持しつつ、
 *   S04 の完全 CRUD および data-model.md の Member.memberId 単調増加採番カウンタを提供する
 */
export class InMemoryMemberRepository implements MemberRepository {
  private readonly items = new Map<string, Member>();
  private lastSequence = 0;

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Member.formatMemberId(nextSequence);
  }

  async findAll(): Promise<readonly Member[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.memberId.localeCompare(b.memberId),
    );
  }

  async findById(memberId: string): Promise<Member | null> {
    return this.items.get(memberId) ?? null;
  }

  async save(member: Member): Promise<void> {
    this.items.set(member.memberId, member);
    const seq = Member.parseSequence(member.memberId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
  }

  async delete(memberId: string): Promise<void> {
    this.items.delete(memberId);
  }

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    for (const member of this.items.values()) {
      if (member.partnerId === partnerId) {
        return true;
      }
    }
    return false;
  }

  async findByPartnerId(partnerId: string): Promise<readonly MemberProps[]> {
    return Array.from(this.items.values())
      .filter((member) => member.partnerId === partnerId)
      .sort((a, b) => a.memberId.localeCompare(b.memberId))
      .map((member) => member.toProps());
  }

  seed(members: readonly MemberProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of members) {
      const entity = Member.create(props);
      this.items.set(entity.memberId, entity);
      const seq = Member.parseSequence(entity.memberId);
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
