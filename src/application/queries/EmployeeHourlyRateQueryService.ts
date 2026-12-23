import { EmployeeHourlyRate } from '../../domain/models';
import type { EmployeeHourlyRateRepository, EmployeeRepository } from '../../domain/repositories';
import type {
  EmployeeHourlyRateListItem,
  EmployeeHourlyRateQuery,
  SearchEmployeeHourlyRatesCriteria,
} from '../usecases';

const UNKNOWN_EMPLOYEE_LABEL = '（未登録の社員）';

/**
 * S06 社員時間単価一覧・論理従属終了年月日算出・検索/社員フィルタ クエリサービス（副作用ゼロ）
 * - 重要：必ず全履歴に対して resolveEffectivePeriods を適用した後にフィルタを行うことで、
 *   絞り込みによる effectiveEndDate の算出歪みを構造的に防止する
 */
export class EmployeeHourlyRateQueryService implements EmployeeHourlyRateQuery {
  private readonly rateRepository: EmployeeHourlyRateRepository;
  private readonly employeeRepository: EmployeeRepository;

  constructor(
    rateRepository: EmployeeHourlyRateRepository,
    employeeRepository: EmployeeRepository,
  ) {
    this.rateRepository = rateRepository;
    this.employeeRepository = employeeRepository;
  }

  async list(
    criteria?: SearchEmployeeHourlyRatesCriteria,
  ): Promise<readonly EmployeeHourlyRateListItem[]> {
    const [rates, employees] = await Promise.all([
      this.rateRepository.findAll(),
      this.employeeRepository.findAll(),
    ]);

    const employeeNameMap = new Map<string, string>();
    for (const employee of employees) {
      employeeNameMap.set(employee.employeeId, employee.employeeName);
    }

    const resolvedRates = EmployeeHourlyRate.resolveEffectivePeriods(rates);
    const keyword = criteria?.keyword ?? '';
    const filterEmployeeId = criteria?.employeeId;

    return resolvedRates
      .filter((item) => {
        const employeeName = employeeNameMap.get(item.employeeId) ?? UNKNOWN_EMPLOYEE_LABEL;
        return EmployeeHourlyRate.matchesCriteria(item, employeeName, keyword, filterEmployeeId);
      })
      .map((item) => ({
        ...item,
        employeeName: employeeNameMap.get(item.employeeId) ?? UNKNOWN_EMPLOYEE_LABEL,
      }));
  }

  async findByKey(
    employeeId: string,
    startMonth: string,
  ): Promise<EmployeeHourlyRateListItem | null> {
    const normalizedEmpId = employeeId.trim();
    const normalizedStart = startMonth.trim();
    const sameEmployeeRates = await this.rateRepository.findByEmployeeId(normalizedEmpId);
    const resolved = EmployeeHourlyRate.resolveEffectivePeriods(sameEmployeeRates);
    const target = resolved.find(
      (item) => item.employeeId === normalizedEmpId && item.startMonth === normalizedStart,
    );
    if (!target) {
      return null;
    }

    const employee = await this.employeeRepository.findById(normalizedEmpId);
    return {
      ...target,
      employeeName: employee ? employee.employeeName : UNKNOWN_EMPLOYEE_LABEL,
    };
  }
}
