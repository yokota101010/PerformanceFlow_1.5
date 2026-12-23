import {
  EMPLOYEE_HOURLY_RATE_ERROR_CODES,
  EmployeeHourlyRate,
  EmployeeHourlyRateDomainError,
} from '../../domain/models';
import type { EmployeeHourlyRateProps } from '../../domain/models';
import type {
  EmployeeHourlyRateRepository,
  EmployeeRepository,
  MonthlyEmployeeWorkHoursRepository,
} from '../../domain/repositories';
import type {
  DeleteEmployeeHourlyRateCommand,
  EmployeeHourlyRateUseCase,
  RegisterEmployeeHourlyRateCommand,
  UpdateEmployeeHourlyRateCommand,
} from '../usecases';

/**
 * S06 社員時間単価管理アプリケーションサービス（Command系・単一集約調整役）
 * - FK存在検証・複合PK重複検証・単価検証・Option B2 有効期間内工数削除検証は
 *   すべて EmployeeHourlyRate ドメインへ委譲する
 */
export class EmployeeHourlyRateService implements EmployeeHourlyRateUseCase {
  private readonly rateRepository: EmployeeHourlyRateRepository;
  private readonly employeeRepository: EmployeeRepository;
  private readonly workHoursRepository: MonthlyEmployeeWorkHoursRepository;

  constructor(
    rateRepository: EmployeeHourlyRateRepository,
    employeeRepository: EmployeeRepository,
    workHoursRepository: MonthlyEmployeeWorkHoursRepository,
  ) {
    this.rateRepository = rateRepository;
    this.employeeRepository = employeeRepository;
    this.workHoursRepository = workHoursRepository;
  }

  async register(command: RegisterEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps> {
    const rate = EmployeeHourlyRate.create({
      employeeId: command.employeeId,
      startMonth: command.startMonth,
      hourlyRate: command.hourlyRate,
    });

    const existingEmployee = await this.employeeRepository.findById(rate.employeeId);
    EmployeeHourlyRate.validateEmployeeExists(rate.employeeId, existingEmployee);

    const existingRate = await this.rateRepository.findByKey(rate.employeeId, rate.startMonth);
    EmployeeHourlyRate.validateNotDuplicate(rate.employeeId, rate.startMonth, existingRate);

    await this.rateRepository.save(rate);
    return rate.toProps();
  }

  async update(command: UpdateEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps> {
    const existing = await this.rateRepository.findByKey(
      command.employeeId.trim(),
      command.startMonth.trim(),
    );
    if (!existing) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_NOT_FOUND,
        `対象の社員時間単価（${command.employeeId} / ${command.startMonth}）が見つかりません。`,
      );
    }

    const updated = existing.withHourlyRate(command.hourlyRate);
    await this.rateRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeleteEmployeeHourlyRateCommand): Promise<void> {
    const existing = await this.rateRepository.findByKey(
      command.employeeId.trim(),
      command.startMonth.trim(),
    );
    if (!existing) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_NOT_FOUND,
        `対象の社員時間単価（${command.employeeId} / ${command.startMonth}）が見つかりません。`,
      );
    }

    const [sameEmployeeRates, workHoursList] = await Promise.all([
      this.rateRepository.findByEmployeeId(existing.employeeId),
      this.workHoursRepository.findByEmployeeId(existing.employeeId),
    ]);
    EmployeeHourlyRate.validateDeletable(existing, sameEmployeeRates, workHoursList);

    await this.rateRepository.delete(existing.employeeId, existing.startMonth);
  }
}
