import { EmployeeHourlyRate } from '../../domain/models';
import type { EmployeeHourlyRateProps } from '../../domain/models';
import type { EmployeeHourlyRateRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ EmployeeHourlyRate リポジトリ
 * - S02 の参照契約（existsByEmployeeId / findByEmployeeId）を後方互換維持しつつ、
 *   S06 の複合主キー (employeeId, startMonth) 完全 CRUD を提供する
 */
export class InMemoryEmployeeHourlyRateRepository implements EmployeeHourlyRateRepository {
  private readonly items = new Map<string, EmployeeHourlyRate>();

  async findAll(): Promise<readonly EmployeeHourlyRate[]> {
    return Array.from(this.items.values()).sort(EmployeeHourlyRate.compare);
  }

  async findByKey(employeeId: string, startMonth: string): Promise<EmployeeHourlyRate | null> {
    return this.items.get(EmployeeHourlyRate.compositeKey(employeeId, startMonth)) ?? null;
  }

  async save(rate: EmployeeHourlyRate): Promise<void> {
    this.items.set(EmployeeHourlyRate.compositeKey(rate.employeeId, rate.startMonth), rate);
  }

  async delete(employeeId: string, startMonth: string): Promise<void> {
    this.items.delete(EmployeeHourlyRate.compositeKey(employeeId, startMonth));
  }

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    for (const rate of this.items.values()) {
      if (rate.employeeId === employeeId) {
        return true;
      }
    }
    return false;
  }

  async findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]> {
    return Array.from(this.items.values())
      .filter((rate) => rate.employeeId === employeeId)
      .sort(EmployeeHourlyRate.compare)
      .map((rate) => rate.toProps());
  }

  seed(rates: readonly EmployeeHourlyRateProps[]): void {
    this.items.clear();
    for (const props of rates) {
      const entity = EmployeeHourlyRate.create(props);
      this.items.set(EmployeeHourlyRate.compositeKey(entity.employeeId, entity.startMonth), entity);
    }
  }

  clear(): void {
    this.items.clear();
  }
}
