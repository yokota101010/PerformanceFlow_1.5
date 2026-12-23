import type { EmployeeHourlyRate, EmployeeHourlyRateProps } from '../models';

/**
 * 社員時間単価集約のリポジトリインターフェース
 * - S02 の参照契約（existsByEmployeeId / findByEmployeeId）を後方互換維持しつつ、
 *   S06 の複合主キー (employeeId, startMonth) 完全 CRUD 契約へ拡張する
 */
export interface EmployeeHourlyRateRepository {
  /** 登録済みの全社員時間単価を employeeId 昇順 → startMonth 昇順で取得する */
  findAll(): Promise<readonly EmployeeHourlyRate[]>;
  /** 複合主キー (employeeId, startMonth) の社員時間単価を取得する（存在しない場合は null） */
  findByKey(employeeId: string, startMonth: string): Promise<EmployeeHourlyRate | null>;
  /** 社員時間単価を新規保存または上書き保存する（単一集約・独立属性のみ永続化） */
  save(rate: EmployeeHourlyRate): Promise<void>;
  /** 複合主キー (employeeId, startMonth) の社員時間単価を削除する */
  delete(employeeId: string, startMonth: string): Promise<void>;
  /** [S02 互換] 指定した employeeId に紐づく社員時間単価が1件以上存在するかを判定する */
  existsByEmployeeId(employeeId: string): Promise<boolean>;
  /** [S02 互換] 指定した employeeId に紐づく社員時間単価一覧を startMonth 昇順で取得する */
  findByEmployeeId(employeeId: string): Promise<readonly EmployeeHourlyRateProps[]>;
}
