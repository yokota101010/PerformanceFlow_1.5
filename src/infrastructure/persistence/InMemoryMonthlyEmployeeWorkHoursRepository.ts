import type { MonthlyEmployeeWorkHoursProps } from '../../domain/models';
import type { MonthlyEmployeeWorkHoursRepository } from '../../domain/repositories';

/**
 * S02 におけるテスト用インメモリ MonthlyEmployeeWorkHours 参照専用リポジトリ
 * - data-model.md の MonthlyEmployeeWorkHours.employeeId 参照整合性確認を提供する
 */
export class InMemoryMonthlyEmployeeWorkHoursRepository
  implements MonthlyEmployeeWorkHoursRepository
{
  private items: readonly MonthlyEmployeeWorkHoursProps[] = [];

  async existsByEmployeeId(employeeId: string): Promise<boolean> {
    return this.items.some((entry) => entry.employeeId === employeeId);
  }

  async findByEmployeeId(employeeId: string): Promise<readonly MonthlyEmployeeWorkHoursProps[]> {
    return this.items.filter((entry) => entry.employeeId === employeeId);
  }

  seed(entries: readonly MonthlyEmployeeWorkHoursProps[]): void {
    this.items = entries.map((entry) => ({ ...entry }));
  }

  clear(): void {
    this.items = [];
  }
}
