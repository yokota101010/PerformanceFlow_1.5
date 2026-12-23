/**
 * S06 (006-employee-hourly-rate): インターフェース契約仕様
 *
 * 実装時は constitution.md 3.2 節の配置ルールに従って
 * src/domain/ および src/application/ へ分割配置する。
 */

// ============================================================================
// 1. Domain Models & Error Contracts (src/domain/models/)
// ============================================================================

/** 永続化対象（独立属性のみ・論理従属 effectiveEndDate は含めない） */
export interface EmployeeHourlyRateProps {
  readonly employeeId: string;
  readonly startMonth: string;
  readonly hourlyRate: number;
}

/** 論理従属 effectiveEndDate をオンデマンド算出したドメイン解決結果 */
export interface ResolvedEmployeeHourlyRate extends EmployeeHourlyRateProps {
  readonly effectiveEndDate: string;
}

/** 実装時の具象エンティティ `EmployeeHourlyRate`（`implements EmployeeHourlyRateProps`）の振る舞い契約 */
export interface EmployeeHourlyRateEntityContract extends EmployeeHourlyRateProps {
  /** 複合主キー (employeeId, startMonth) を不変のまま維持し、単価のみ更新した新インスタンスを返す */
  withHourlyRate(newHourlyRate: number): EmployeeHourlyRateEntityContract;
  toProps(): EmployeeHourlyRateProps;
}

export const EMPLOYEE_HOURLY_RATE_ERROR_CODES = {
  INVALID_EMPLOYEE_ID: 'INVALID_EMPLOYEE_ID',
  INVALID_START_MONTH: 'INVALID_START_MONTH',
  INVALID_HOURLY_RATE: 'INVALID_HOURLY_RATE',
  EMPLOYEE_NOT_FOUND: 'EMPLOYEE_NOT_FOUND',
  DUPLICATE_RATE_KEY: 'DUPLICATE_RATE_KEY',
  RATE_NOT_FOUND: 'RATE_NOT_FOUND',
  RATE_USED_BY_WORK_HOURS: 'RATE_USED_BY_WORK_HOURS',
} as const;

export type EmployeeHourlyRateErrorCode =
  (typeof EMPLOYEE_HOURLY_RATE_ERROR_CODES)[keyof typeof EMPLOYEE_HOURLY_RATE_ERROR_CODES];

export interface EmployeeHourlyRateDomainErrorContract extends Error {
  readonly code: EmployeeHourlyRateErrorCode;
}

// ============================================================================
// 2. Domain Repository Contracts (src/domain/repositories/)
// ============================================================================

/** S02 の参照専用契約を後方互換維持しつつ、S06 の完全 CRUD 契約へ拡張 */
export interface EmployeeHourlyRateRepository {
  /** 登録済みの全社員時間単価を employeeId 昇順 → startMonth 昇順で取得する */
  findAll(): Promise<readonly EmployeeHourlyRateEntityContract[]>;
  /** 複合主キー (employeeId, startMonth) で社員時間単価を取得する（存在しない場合は null） */
  findByKey(
    employeeId: string,
    startMonth: string,
  ): Promise<EmployeeHourlyRateEntityContract | null>;
  /** 社員時間単価を新規保存または上書き保存する（単一集約・独立属性のみ永続化） */
  save(rate: EmployeeHourlyRateEntityContract): Promise<void>;
  /** 複合主キー (employeeId, startMonth) の社員時間単価を削除する */
  delete(employeeId: string, startMonth: string): Promise<void>;
  /** [S02 互換] 指定した employeeId に紐づく社員時間単価が1件以上存在するかを判定する */
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  /** [S02 互換] 指定した employeeId に紐づく社員時間単価一覧を startMonth 昇順で取得する */
  findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]>;
}

// ============================================================================
// 3. Application Command DTO & UseCase / Query Contracts (src/application/usecases/)
// ============================================================================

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

export interface SearchEmployeeHourlyRatesCriteria {
  readonly keyword?: string;
  readonly employeeId?: string;
}

/** 一覧・単一照会用の読み取りDTO（社員名＋論理従属 effectiveEndDate を結合済み） */
export interface EmployeeHourlyRateListItem extends ResolvedEmployeeHourlyRate {
  readonly employeeName: string;
}

/** 書き込み系抽象インターフェース（Command） */
export interface EmployeeHourlyRateUseCase {
  register(command: RegisterEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps>;
  update(command: UpdateEmployeeHourlyRateCommand): Promise<EmployeeHourlyRateProps>;
  delete(command: DeleteEmployeeHourlyRateCommand): Promise<void>;
}

/** 読み込み系抽象インターフェース（Query・副作用なし） */
export interface EmployeeHourlyRateQuery {
  list(criteria?: SearchEmployeeHourlyRatesCriteria): Promise<readonly EmployeeHourlyRateListItem[]>;
  findByKey(employeeId: string, startMonth: string): Promise<EmployeeHourlyRateListItem | null>;
}
