/**
 * S02 (002-employee-management): インターフェース契約仕様
 *
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

export interface EmployeeProps {
  readonly employeeId: string;
  readonly employeeName: string;
}

/** 実装時の具象エンティティ `Employee`（`implements EmployeeProps`）の振る舞い契約 */
export interface EmployeeEntityContract extends EmployeeProps {
  withEmployeeName(newName: string): EmployeeEntityContract;
  matchesKeyword(keyword: string): boolean;
  toProps(): EmployeeProps;
}

export interface EmployeeHourlyRateProps {
  readonly employeeId: string;
  readonly startMonth: string;
  readonly hourlyRate: number;
}

export interface MonthlyEmployeeWorkHoursProps {
  readonly contractId: string;
  readonly employeeId: string;
  readonly yearMonth: string;
  readonly workHours: number;
}

export interface EmployeeDeletionReferenceCheck {
  readonly hasHourlyRates: boolean;
  readonly hasWorkHours: boolean;
}

export const EMPLOYEE_ERROR_CODES = {
  INVALID_EMPLOYEE_ID: 'INVALID_EMPLOYEE_ID',
  INVALID_EMPLOYEE_NAME: 'INVALID_EMPLOYEE_NAME',
  EMPLOYEE_NOT_FOUND: 'EMPLOYEE_NOT_FOUND',
  EMPLOYEE_HAS_RELATED_RECORDS: 'EMPLOYEE_HAS_RELATED_RECORDS',
  EMPLOYEE_ID_EXHAUSTED: 'EMPLOYEE_ID_EXHAUSTED',
} as const;

export type EmployeeErrorCode =
  (typeof EMPLOYEE_ERROR_CODES)[keyof typeof EMPLOYEE_ERROR_CODES];

export interface EmployeeDomainErrorContract extends Error {
  readonly code: EmployeeErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

export interface EmployeeRepository {
  /** 規約 EMP001〜EMP999 に従う単調増加の次期社員IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全社員を employeeId 昇順で取得する（実装時は具象 Employee クラスを返却） */
  findAll(): Promise<readonly EmployeeEntityContract[]>;
  /** 指定した employeeId の社員を取得する（存在しない場合は null） */
  findById(employeeId: string): Promise<EmployeeEntityContract | null>;
  /** 社員を新規保存または上書き保存する（単一集約） */
  save(employee: EmployeeEntityContract): Promise<void>;
  /** 指定した employeeId の社員を削除する（採番カウンタは減算しない） */
  delete(employeeId: string): Promise<void>;
}

/** S02 における参照専用 EmployeeHourlyRate リポジトリ契約 */
export interface EmployeeHourlyRateRepository {
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]>;
}

/** S02 における参照専用 MonthlyEmployeeWorkHours リポジトリ契約 */
export interface MonthlyEmployeeWorkHoursRepository {
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  findByEmployeeId(employeeId: string): Promise<readonly MonthlyEmployeeWorkHoursProps[]>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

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

export interface SearchEmployeesCriteria {
  readonly keyword?: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface EmployeeManagementUseCase {
  register(command: RegisterEmployeeCommand): Promise<EmployeeProps>;
  update(command: UpdateEmployeeCommand): Promise<EmployeeProps>;
  delete(command: DeleteEmployeeCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface EmployeeListQuery {
  list(criteria?: SearchEmployeesCriteria): Promise<readonly EmployeeProps[]>;
  findById(employeeId: string): Promise<EmployeeProps | null>;
}
