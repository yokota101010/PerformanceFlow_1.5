import type { EmployeeProps } from '../../domain/models';

export interface SearchEmployeesCriteria {
  readonly keyword?: string;
}

/**
 * S02 社員一覧・検索 読み込み系クエリ抽象インターフェース（副作用なし）
 */
export interface EmployeeListQuery {
  list(criteria?: SearchEmployeesCriteria): Promise<readonly EmployeeProps[]>;
  findById(employeeId: string): Promise<EmployeeProps | null>;
}
