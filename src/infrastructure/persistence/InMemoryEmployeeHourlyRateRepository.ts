import type { EmployeeHourlyRateProps } from '../../domain/models';
import type { EmployeeHourlyRateRepository } from '../../domain/repositories';

/**
 * S02 におけるテスト用インメモリ EmployeeHourlyRate 参照専用リポジトリ
 * - data-model.md の EmployeeHourlyRate.employeeId 参照整合性確認を提供する
 */
export class InMemoryEmployeeHourlyRateRepository implements EmployeeHourlyRateRepository {
  private items: readonly EmployeeHourlyRateProps[] = [];

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    return this.items.some((rate) => rate.employeeId === employeeId);
  }

  async findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]> {
    return this.items.filter((rate) => rate.employeeId === employeeId);
  }

  seed(rates: readonly EmployeeHourlyRateProps[]): void {
    this.items = rates.map((rate) => ({ ...rate }));
  }

  clear(): void {
    this.items = [];
  }
}
