import { Employee } from '../../domain/models';
import type { EmployeeProps } from '../../domain/models';
import type { EmployeeRepository } from '../../domain/repositories';

/**
 * テスト用インメモリ Employee リポジトリ
 * - data-model.md の Employee.employeeId 単調増加採番カウンタを保持し、削除時もカウンタを減算しない
 */
export class InMemoryEmployeeRepository implements EmployeeRepository {
  private readonly items = new Map<string, Employee>();
  private lastSequence = 0;

  async nextIdentity(): Promise<string> {
    const nextSequence = this.lastSequence + 1;
    return Employee.formatEmployeeId(nextSequence);
  }

  async findAll(): Promise<readonly Employee[]> {
    return Array.from(this.items.values()).sort((a, b) =>
      a.employeeId.localeCompare(b.employeeId),
    );
  }

  async findById(employeeId: string): Promise<Employee | null> {
    return this.items.get(employeeId) ?? null;
  }

  async save(employee: Employee): Promise<void> {
    this.items.set(employee.employeeId, employee);
    const seq = Employee.parseSequence(employee.employeeId);
    if (seq > this.lastSequence) {
      this.lastSequence = seq;
    }
  }

  async delete(employeeId: string): Promise<void> {
    this.items.delete(employeeId);
  }

  /** テスト・デバッグ用：指定シードデータで初期化しカウンタを最大ID以上へ同期する */
  seed(employees: readonly EmployeeProps[], lastSequence?: number): void {
    this.items.clear();
    let maxSeq = 0;
    for (const props of employees) {
      const entity = Employee.create(props);
      this.items.set(entity.employeeId, entity);
      const seq = Employee.parseSequence(entity.employeeId);
      if (seq > maxSeq) {
        maxSeq = seq;
      }
    }
    this.lastSequence = Math.max(maxSeq, lastSequence ?? 0);
  }

  /** テスト・デバッグ用：全件およびカウンタを初期化する */
  clear(): void {
    this.items.clear();
    this.lastSequence = 0;
  }

  /** テスト・デバッグ用：現在の採番カウンタを観測する */
  getLastSequence(): number {
    return this.lastSequence;
  }
}
