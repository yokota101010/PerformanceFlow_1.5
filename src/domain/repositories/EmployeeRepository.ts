import type { Employee } from '../models';

/**
 * 社員集約リポジトリインターフェース
 */
export interface EmployeeRepository {
  /** 規約 EMP001〜EMP999 に従う単調増加の次期社員IDを採番する */
  nextIdentity(): Promise<string>;
  /** 登録済みの全社員を employeeId 昇順で取得する */
  findAll(): Promise<readonly Employee[]>;
  /** 指定した employeeId の社員を取得する（存在しない場合は null） */
  findById(employeeId: string): Promise<Employee | null>;
  /** 社員を新規保存または上書き保存する（単一集約） */
  save(employee: Employee): Promise<void>;
  /** 指定した employeeId の社員を削除する（採番カウンタは減算しない） */
  delete(employeeId: string): Promise<void>;
}
