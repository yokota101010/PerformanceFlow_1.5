import type { ResolvedEmployeeHourlyRate } from '../../domain/models';

export interface SearchEmployeeHourlyRatesCriteria {
  readonly keyword?: string;
  readonly employeeId?: string;
}

/** 一覧・単一照会用の読み取りDTO（社員名＋論理従属 effectiveEndDate を結合済み） */
export interface EmployeeHourlyRateListItem extends ResolvedEmployeeHourlyRate {
  readonly employeeName: string;
}

/**
 * S06 社員時間単価管理の読み込み系抽象インターフェース（Query・副作用なし）
 */
export interface EmployeeHourlyRateQuery {
  list(criteria?: SearchEmployeeHourlyRatesCriteria): Promise<readonly EmployeeHourlyRateListItem[]>;
  findByKey(employeeId: string, startMonth: string): Promise<EmployeeHourlyRateListItem | null>;
}
