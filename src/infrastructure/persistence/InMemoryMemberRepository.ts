import type { MemberProps } from '../../domain/models';
import type { MemberRepository } from '../../domain/repositories';

/**
 * S03 におけるテスト用インメモリ Member 参照専用リポジトリ
 * - data-model.md の Member.partnerId 参照整合性確認を提供する
 */
export class InMemoryMemberRepository implements MemberRepository {
  private items: readonly MemberProps[] = [];

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    return this.items.some((member) => member.partnerId === partnerId);
  }

  async findByPartnerId(partnerId: string): Promise<readonly MemberProps[]> {
    return this.items.filter((member) => member.partnerId === partnerId);
  }

  seed(members: readonly MemberProps[]): void {
    this.items = members.map((member) => ({ ...member }));
  }

  clear(): void {
    this.items = [];
  }
}
