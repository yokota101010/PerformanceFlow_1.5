import type { MemberMonthlyRateProps } from '../../domain/models';
import type { MemberMonthlyRateRepository } from '../../domain/repositories';

/**
 * S04 におけるテスト用インメモリ MemberMonthlyRate 参照専用リポジトリ
 * - data-model.md の MemberMonthlyRate.memberId 参照整合性確認を提供する
 */
export class InMemoryMemberMonthlyRateRepository implements MemberMonthlyRateRepository {
  private items: readonly MemberMonthlyRateProps[] = [];

  async existsByMemberId(memberId: string): Promise<boolean> {
    return this.items.some((rate) => rate.memberId === memberId);
  }

  async findByMemberId(memberId: string): Promise<readonly MemberMonthlyRateProps[]> {
    return this.items.filter((rate) => rate.memberId === memberId);
  }

  seed(rates: readonly MemberMonthlyRateProps[]): void {
    this.items = rates.map((rate) => ({ ...rate }));
  }

  clear(): void {
    this.items = [];
  }
}
