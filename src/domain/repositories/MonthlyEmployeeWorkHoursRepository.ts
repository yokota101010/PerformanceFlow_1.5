import type { MonthlyEmployeeWorkHoursProps } from '../models';

/**
 * S02 における参照専用 MonthlyEmployeeWorkHours リポジトリインターフェース（書き込み操作は持たない）
 */
export interface MonthlyEmployeeWorkHoursRepository {
  /** 指定した employeeId に紐づく月別案件社員工数が1件以上存在するかを判定する */
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  /** 指定した employeeId に紐づく月別案件社員工数一覧を取得する（参照専用） */
  findByEmployeeId(employeeId: string): Promise<readonly MonthlyEmployeeWorkHoursProps[]>;
}
