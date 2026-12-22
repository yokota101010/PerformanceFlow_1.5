import type { OrderDetailProps } from '../../domain/models';
import type { OrderDetailRepository } from '../../domain/repositories';

/**
 * S04 におけるテスト用インメモリ OrderDetail 参照専用リポジトリ
 * - data-model.md の OrderDetail.memberId 参照整合性確認を提供する
 */
export class InMemoryOrderDetailRepository implements OrderDetailRepository {
  private items: readonly OrderDetailProps[] = [];

  async existsByMemberId(memberId: string): Promise<boolean> {
    return this.items.some((detail) => detail.memberId === memberId);
  }

  async findByMemberId(memberId: string): Promise<readonly OrderDetailProps[]> {
    return this.items.filter((detail) => detail.memberId === memberId);
  }

  seed(details: readonly OrderDetailProps[]): void {
    this.items = details.map((detail) => ({ ...detail }));
  }

  clear(): void {
    this.items = [];
  }
}
