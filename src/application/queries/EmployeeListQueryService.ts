import type { EmployeeProps } from '../../domain/models';
import type { EmployeeRepository } from '../../domain/repositories';
import type { EmployeeListQuery, SearchEmployeesCriteria } from '../usecases';

/**
 * S02 社員一覧・部分一致検索クエリサービス（副作用ゼロ）
 */
export class EmployeeListQueryService implements EmployeeListQuery {
  private readonly employeeRepository: EmployeeRepository;

  constructor(employeeRepository: EmployeeRepository) {
    this.employeeRepository = employeeRepository;
  }

  async list(criteria?: SearchEmployeesCriteria): Promise<readonly EmployeeProps[]> {
    const employees = await this.employeeRepository.findAll();
    const keyword = criteria?.keyword ?? '';
    return employees
      .filter((employee) => employee.matchesKeyword(keyword))
      .map((employee) => employee.toProps());
  }

  async findById(employeeId: string): Promise<EmployeeProps | null> {
    const employee = await this.employeeRepository.findById(employeeId);
    return employee ? employee.toProps() : null;
  }
}
