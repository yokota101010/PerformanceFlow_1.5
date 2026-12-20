import { EMPLOYEE_ERROR_CODES, Employee, EmployeeDomainError } from '../../domain/models';
import type { EmployeeProps } from '../../domain/models';
import type {
  EmployeeHourlyRateRepository,
  EmployeeRepository,
  MonthlyEmployeeWorkHoursRepository,
} from '../../domain/repositories';
import type {
  DeleteEmployeeCommand,
  EmployeeManagementUseCase,
  RegisterEmployeeCommand,
  UpdateEmployeeCommand,
} from '../usecases';

/**
 * S02 社員管理アプリケーションサービス（Command系・単一集約調整役）
 * - ドメインルール検証はすべて Employee エンティティへ委譲する
 * - 社員名に一意制約はないため同姓同名の登録・更新を許容する
 */
export class EmployeeManagementService implements EmployeeManagementUseCase {
  private readonly employeeRepository: EmployeeRepository;
  private readonly hourlyRateRepository: EmployeeHourlyRateRepository;
  private readonly workHoursRepository: MonthlyEmployeeWorkHoursRepository;

  constructor(
    employeeRepository: EmployeeRepository,
    hourlyRateRepository: EmployeeHourlyRateRepository,
    workHoursRepository: MonthlyEmployeeWorkHoursRepository,
  ) {
    this.employeeRepository = employeeRepository;
    this.hourlyRateRepository = hourlyRateRepository;
    this.workHoursRepository = workHoursRepository;
  }

  async register(command: RegisterEmployeeCommand): Promise<EmployeeProps> {
    // 採番前に名称の単項目検証を行う（不正入力時の無駄な採番チェックを回避）
    Employee.validateAndNormalizeName(command.employeeName);
    const nextId = await this.employeeRepository.nextIdentity();
    const employee = Employee.create({
      employeeId: nextId,
      employeeName: command.employeeName,
    });

    await this.employeeRepository.save(employee);
    return employee.toProps();
  }

  async update(command: UpdateEmployeeCommand): Promise<EmployeeProps> {
    const existing = await this.employeeRepository.findById(command.employeeId);
    if (!existing) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.EMPLOYEE_NOT_FOUND,
        `対象の社員（${command.employeeId}）が見つかりません。`,
      );
    }

    const updated = existing.withEmployeeName(command.employeeName);
    await this.employeeRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeleteEmployeeCommand): Promise<void> {
    const existing = await this.employeeRepository.findById(command.employeeId);
    if (!existing) {
      throw new EmployeeDomainError(
        EMPLOYEE_ERROR_CODES.EMPLOYEE_NOT_FOUND,
        `対象の社員（${command.employeeId}）が見つかりません。`,
      );
    }

    const [hasHourlyRates, hasWorkHours] = await Promise.all([
      this.hourlyRateRepository.existsByEmployeeId(existing.employeeId),
      this.workHoursRepository.existsByEmployeeId(existing.employeeId),
    ]);
    Employee.validateDeletable({ hasHourlyRates, hasWorkHours }, existing.employeeId);

    await this.employeeRepository.delete(existing.employeeId);
  }
}
