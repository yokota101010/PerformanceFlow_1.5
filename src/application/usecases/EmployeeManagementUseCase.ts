import type { EmployeeProps } from '../../domain/models';

export interface RegisterEmployeeCommand {
  readonly employeeName: string;
}

export interface UpdateEmployeeCommand {
  readonly employeeId: string;
  readonly employeeName: string;
}

export interface DeleteEmployeeCommand {
  readonly employeeId: string;
}

/**
 * S02 社員管理 書き込み系ユースケース抽象インターフェース
 */
export interface EmployeeManagementUseCase {
  register(command: RegisterEmployeeCommand): Promise<EmployeeProps>;
  update(command: UpdateEmployeeCommand): Promise<EmployeeProps>;
  delete(command: DeleteEmployeeCommand): Promise<void>;
}
