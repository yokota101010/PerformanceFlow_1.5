/**
 * LocalStorage キーおよびスキーマバージョン定数
 */
export const STORAGE_KEYS = {
  PROJECTS: 'performanceflow:projects',
  MATTERS: 'performanceflow:matters',
  EMPLOYEES: 'performanceflow:employees',
  EMPLOYEE_HOURLY_RATES: 'performanceflow:employee-hourly-rates',
  MONTHLY_EMPLOYEE_WORK_HOURS: 'performanceflow:monthly-employee-work-hours',
} as const;

export const STORAGE_SCHEMA_VERSION = 1;
