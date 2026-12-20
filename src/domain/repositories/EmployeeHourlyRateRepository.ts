import type { EmployeeHourlyRateProps } from '../models';

/**
 * S02 における参照専用 EmployeeHourlyRate リポジトリインターフェース（書き込み操作は持たない）
 */
export interface EmployeeHourlyRateRepository {
  /** 指定した employeeId に紐づく社員時間単価が1件以上存在するかを判定する */
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  /** 指定した employeeId に紐づく社員時間単価一覧を取得する（参照専用） */
  findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]>;
}
