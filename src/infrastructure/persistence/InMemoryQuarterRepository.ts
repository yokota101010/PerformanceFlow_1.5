import { Quarter } from '../../domain/models';
import type { QuarterProps } from '../../domain/models';
import type { QuarterRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ Quarter リポジトリ
 * - テストの独立性を高めるため 0 件開始とし、必要に応じて seed() で標準 4 件等を明示投入する
 */
export class InMemoryQuarterRepository implements QuarterRepository {
  private readonly items = new Map<string, Quarter>();

  async findAll(): Promise<readonly Quarter[]> {
    return Array.from(this.items.values()).sort(Quarter.compare);
  }

  async findById(quarterCode: string): Promise<Quarter | null> {
    return this.items.get(quarterCode) ?? null;
  }

  async save(quarter: Quarter): Promise<void> {
    this.items.set(quarter.quarterCode, quarter);
  }

  async delete(quarterCode: string): Promise<void> {
    this.items.delete(quarterCode);
  }

  seed(quarters: readonly QuarterProps[]): void {
    this.items.clear();
    for (const props of quarters) {
      const entity = Quarter.create(props);
      this.items.set(entity.quarterCode, entity);
    }
  }

  clear(): void {
    this.items.clear();
  }
}
