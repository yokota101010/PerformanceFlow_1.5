import type { EmployeeHourlyRateProps } from '../../domain/models';

export interface RegisterEmployeeHourlyRateCommand {
  readonly employeeId: string;
  readonly startMonth: string;
  readonly hourlyRate: number;
}

/** 複合主キー (employeeId, startMonth) 不変・更新対象は hourlyRate のみ */
export interface UpdateEmployeeHourlyRateCommand {
  readonly employeeId: string;
  readonly startMonth: string;
  readonly hourlyRate: number;
}

export interface DeleteEmployeeHourlyRateCommand {
  readonly employeeId: string;
  readonly startMonth: string;
}

/**
 * S06 社員時間単価管理の書き込み系抽象インターフェース（Command）
 */
export interface EmployeeHourlyRateUseCase {
  register(command: RegisterEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps>;
  update(command: UpdateEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps>;
  delete(command: DeleteEmployeeHourlyRateCommand): Promise<void>;
}
