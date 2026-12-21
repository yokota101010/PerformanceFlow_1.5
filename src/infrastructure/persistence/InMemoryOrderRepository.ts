import type { OrderProps } from '../../domain/models';
import type { OrderRepository } from '../../domain/repositories';

/**
 * S03 におけるテスト用インメモリ Order 参照専用リポジトリ
 * - data-model.md の Order.partnerId 参照整合性確認を提供する
 */
export class InMemoryOrderRepository implements OrderRepository {
  private items: readonly OrderProps[] = [];

  async existsByPartnerId(partnerId: string): Promise<boolean> {
    return this.items.some((order) => order.partnerId === partnerId);
  }

  async findByPartnerId(partnerId: string): Promise<readonly OrderProps[]> {
    return this.items.filter((order) => order.partnerId === partnerId);
  }

  seed(orders: readonly OrderProps[]): void {
    this.items = orders.map((order) => ({ ...order }));
  }

  clear(): void {
    this.items = [];
  }
}
