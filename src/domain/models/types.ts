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

/** 論理従属 effectiveEndDate をオンデマンド算出したドメイン解決結果（非永続化） */
export interface ResolvedEmployeeHourlyRate extends EmployeeHourlyRateProps {
  readonly effectiveEndDate: string;
}

export interface MonthlyEmployeeWorkHoursProps {
  readonly contractId: string;
  readonly employeeId: string;
  readonly yearMonth: string;
  readonly workHours: number;
}

export interface PartnerProps {
  readonly partnerId: string;
  readonly partnerName: string;
}

export interface MemberProps {
  readonly memberId: string;
  readonly partnerId: string;
  readonly memberName: string;
}

export interface OrderProps {
  readonly orderId: string;
  readonly contractId: string;
  readonly partnerId: string;
  readonly yearMonth: string;
}

export interface MemberMonthlyRateProps {
  readonly memberId: string;
  readonly startMonth: string;
  readonly monthlyRate: number;
}

export interface OrderDetailProps {
  readonly orderId: string;
  readonly memberId: string;
  readonly orderManMonths: number;
}

export type QuarterCode = '1Q' | '2Q' | '3Q' | '4Q';

export type HalfYearType = '上期' | '下期';

export interface QuarterProps {
  readonly quarterCode: QuarterCode;
  readonly halfYearType: HalfYearType;
  readonly periodLabel: string;
}
