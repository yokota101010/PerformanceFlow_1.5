import {
  EMPLOYEE_HOURLY_RATE_ERROR_CODES,
  EmployeeHourlyRateDomainError,
} from './EmployeeHourlyRateErrors';
import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MonthlyEmployeeWorkHoursProps,
  ResolvedEmployeeHourlyRate,
} from './types';

export const EMPLOYEE_HOURLY_RATE_CONSTRAINTS = {
  EMPLOYEE_ID_PATTERN: /^EMP(?!000)\d{3}$/,
  START_MONTH_PATTERN: /^(?!0000)\d{4}-(0[1-9]|1[0-2])-01$/,
  MIN_HOURLY_RATE: 1,
  MAX_END_DATE: '9999-12-31',
} as const;

/**
 * 社員時間単価集約ルートエンティティ（複合主キー: employeeId + startMonth）
 * - 独立属性（employeeId, startMonth, hourlyRate）のみを保持・永続化対象とする
 * - 論理従属属性（effectiveEndDate）は永続化せず、同一社員グループの履歴からオンデマンド算出する
 * - 登録後は複合主キー (employeeId, startMonth) を不変とし、更新対象は hourlyRate のみとする
 */
export class EmployeeHourlyRate implements EmployeeHourlyRateProps {
  readonly employeeId: string;
  readonly startMonth: string;
  readonly hourlyRate: number;

  constructor(props: EmployeeHourlyRateProps) {
    const employeeId = EmployeeHourlyRate.validateEmployeeId(props.employeeId);
    const startMonth = EmployeeHourlyRate.validateStartMonth(props.startMonth);
    const hourlyRate = EmployeeHourlyRate.validateHourlyRate(props.hourlyRate);

    this.employeeId = employeeId;
    this.startMonth = startMonth;
    this.hourlyRate = hourlyRate;
  }

  static create(props: EmployeeHourlyRateProps): EmployeeHourlyRate {
    return new EmployeeHourlyRate(props);
  }

  static compositeKey(employeeId: string, startMonth: string): string {
    return `${employeeId}::${startMonth}`;
  }

  static validateEmployeeId(employeeId: string): string {
    const normalized = employeeId.trim();
    if (!EMPLOYEE_HOURLY_RATE_CONSTRAINTS.EMPLOYEE_ID_PATTERN.test(normalized)) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_EMPLOYEE_ID,
        `社員IDは EMP001〜EMP999 の形式で指定してください（指定値: "${employeeId}"）。`,
      );
    }
    return normalized;
  }

  static validateStartMonth(startMonth: string): string {
    const normalized = startMonth.trim();
    if (!EMPLOYEE_HOURLY_RATE_CONSTRAINTS.START_MONTH_PATTERN.test(normalized)) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_START_MONTH,
        `開始年月は YYYY-MM-01（月初日固定）形式で指定してください（指定値: "${startMonth}"）。`,
      );
    }
    return normalized;
  }

  static validateHourlyRate(hourlyRate: number): number {
    if (
      typeof hourlyRate !== 'number' ||
      !Number.isSafeInteger(hourlyRate) ||
      hourlyRate < EMPLOYEE_HOURLY_RATE_CONSTRAINTS.MIN_HOURLY_RATE
    ) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.INVALID_HOURLY_RATE,
        `単価は ${EMPLOYEE_HOURLY_RATE_CONSTRAINTS.MIN_HOURLY_RATE} 円以上の整数で入力してください。`,
      );
    }
    return hourlyRate;
  }

  /**
   * 複数集約にまたがる FK 存在検証（新規登録時の社員実在ルール）
   */
  static validateEmployeeExists(employeeId: string, existingEmployee: EmployeeProps | null): void {
    EmployeeHourlyRate.validateEmployeeId(employeeId);
    if (!existingEmployee) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.EMPLOYEE_NOT_FOUND,
        `指定された社員（${employeeId}）が見つかりません。先に社員を登録してください。`,
      );
    }
  }

  /**
   * 複合主キー (employeeId, startMonth) の重複検証
   */
  static validateNotDuplicate(
    employeeId: string,
    startMonth: string,
    existing: EmployeeHourlyRateProps | null,
  ): void {
    if (existing) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.DUPLICATE_RATE_KEY,
        `社員 ${employeeId} の開始年月 ${startMonth} は既に登録されています。`,
      );
    }
  }

  /**
   * YYYY-MM-01 形式の開始年月から、うるう年・年跨ぎを正確に考慮した前日（YYYY-MM-DD）を UTC で算出する
   */
  static previousDayOfMonthStart(startMonth: string): string {
    const normalized = EmployeeHourlyRate.validateStartMonth(startMonth);
    const year = Number.parseInt(normalized.slice(0, 4), 10);
    const month = Number.parseInt(normalized.slice(5, 7), 10);
    const prevDate = new Date(0);
    prevDate.setUTCFullYear(year, month - 1, 0);
    const y = String(prevDate.getUTCFullYear()).padStart(4, '0');
    const m = String(prevDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(prevDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * 論理従属属性 `effectiveEndDate`（終了年月日）を同一社員グループ内の開始年月昇順からオンデマンド算出する
   * - 直後に別の期間が続く場合：直後の行の `startMonth` の前日
   * - 最終行の場合：`9999-12-31`
   */
  static resolveEffectivePeriods(
    rates: readonly EmployeeHourlyRateProps[],
  ): readonly ResolvedEmployeeHourlyRate[] {
    const grouped = new Map<string, EmployeeHourlyRateProps[]>();
    for (const rate of rates) {
      const list = grouped.get(rate.employeeId);
      if (list) {
        list.push(rate);
      } else {
        grouped.set(rate.employeeId, [rate]);
      }
    }

    const resolved: ResolvedEmployeeHourlyRate[] = [];
    const sortedEmployeeIds = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));

    for (const empId of sortedEmployeeIds) {
      const empRates = grouped.get(empId)!;
      empRates.sort((a, b) => a.startMonth.localeCompare(b.startMonth));
      for (let i = 0; i < empRates.length; i += 1) {
        const current = empRates[i]!;
        const next = empRates[i + 1];
        const effectiveEndDate = next
          ? EmployeeHourlyRate.previousDayOfMonthStart(next.startMonth)
          : EMPLOYEE_HOURLY_RATE_CONSTRAINTS.MAX_END_DATE;
        resolved.push({
          employeeId: current.employeeId,
          startMonth: current.startMonth,
          hourlyRate: current.hourlyRate,
          effectiveEndDate,
        });
      }
    }

    return resolved;
  }

  /**
   * 複数集約にまたがる削除可否検証（Option B2）
   * - 当該単価履歴の有効期間（startMonth ≦ yearMonth ≦ effectiveEndDate）内に
   *   月別案件社員工数が 1 件でも存在する場合は削除を拒否する
   */
  static validateDeletable(
    target: EmployeeHourlyRateProps,
    sameEmployeeRates: readonly EmployeeHourlyRateProps[],
    workHoursList: readonly MonthlyEmployeeWorkHoursProps[],
  ): void {
    const resolvedList = EmployeeHourlyRate.resolveEffectivePeriods(sameEmployeeRates);
    const resolvedTarget = resolvedList.find(
      (item) =>
        item.employeeId === target.employeeId && item.startMonth === target.startMonth,
    );
    const effectiveEndDate = resolvedTarget
      ? resolvedTarget.effectiveEndDate
      : EMPLOYEE_HOURLY_RATE_CONSTRAINTS.MAX_END_DATE;

    const conflictingMonths = Array.from(
      new Set(
        workHoursList
          .filter(
            (work) =>
              work.employeeId === target.employeeId &&
              work.yearMonth >= target.startMonth &&
              work.yearMonth <= effectiveEndDate,
          )
          .map((work) => work.yearMonth),
      ),
    ).sort((a, b) => a.localeCompare(b));

    if (conflictingMonths.length > 0) {
      throw new EmployeeHourlyRateDomainError(
        EMPLOYEE_HOURLY_RATE_ERROR_CODES.RATE_USED_BY_WORK_HOURS,
        `社員 ${target.employeeId} の単価履歴（${target.startMonth}〜${effectiveEndDate}）は、有効期間内に月別案件社員工数（${conflictingMonths.join(', ')}）が存在するため削除できません。`,
      );
    }
  }

  static compare(a: EmployeeHourlyRateProps, b: EmployeeHourlyRateProps): number {
    const empDiff = a.employeeId.localeCompare(b.employeeId);
    if (empDiff !== 0) {
      return empDiff;
    }
    return a.startMonth.localeCompare(b.startMonth);
  }

  /**
   * 5項目部分一致検索（大小/全半角区別）および社員フィルタ AND 判定
   */
  static matchesCriteria(
    item: ResolvedEmployeeHourlyRate,
    employeeName: string,
    keyword: string,
    filterEmployeeId?: string,
  ): boolean {
    const normalizedFilter = filterEmployeeId?.trim() ?? '';
    if (normalizedFilter.length > 0 && item.employeeId !== normalizedFilter) {
      return false;
    }

    const normalizedKeyword = keyword.trim();
    if (normalizedKeyword.length === 0) {
      return true;
    }

    return (
      item.employeeId.includes(normalizedKeyword) ||
      employeeName.includes(normalizedKeyword) ||
      item.startMonth.includes(normalizedKeyword) ||
      item.effectiveEndDate.includes(normalizedKeyword) ||
      String(item.hourlyRate).includes(normalizedKeyword)
    );
  }

  /**
   * 複合主キー (employeeId, startMonth) を不変のまま維持し、単価のみ更新した不変インスタンスを返す
   */
  withHourlyRate(newHourlyRate: number): EmployeeHourlyRate {
    return new EmployeeHourlyRate({
      employeeId: this.employeeId,
      startMonth: this.startMonth,
      hourlyRate: newHourlyRate,
    });
  }

  toProps(): EmployeeHourlyRateProps {
    return {
      employeeId: this.employeeId,
      startMonth: this.startMonth,
      hourlyRate: this.hourlyRate,
    };
  }
}
