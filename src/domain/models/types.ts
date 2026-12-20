/**
 * ドメインモデルのデータ契約（純粋な interface のみ定義し、具象クラスはインポートしない）
 */

export interface ProjectProps {
  readonly projectId: string;
  readonly projectName: string;
}

export interface MatterProps {
  readonly projectId: string;
  readonly matterId: string;
  readonly matterName: string;
  readonly startDate: string;
  readonly endDate: string;
}

export interface EmployeeProps {
  readonly employeeId: string;
  readonly employeeName: string;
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
