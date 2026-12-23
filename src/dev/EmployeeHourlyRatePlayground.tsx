import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmployeeHourlyRateQueryService } from '../application/queries/EmployeeHourlyRateQueryService';
import { EmployeeHourlyRateService } from '../application/services/EmployeeHourlyRateService';
import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MonthlyEmployeeWorkHoursProps,
} from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findByKey' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '', employeeId: '' }, null, 2),
  findByKey: JSON.stringify({ employeeId: 'EMP001', startMonth: '2026-04-01' }, null, 2),
  register: JSON.stringify(
    { employeeId: 'EMP001', startMonth: '2027-04-01', hourlyRate: 12000 },
    null,
    2,
  ),
  update: JSON.stringify(
    { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11500 },
    null,
    2,
  ),
  delete: JSON.stringify({ employeeId: 'EMP001', startMonth: '2027-04-01' }, null, 2),
};

const DEV_SEED_EMPLOYEES: readonly EmployeeProps[] = [
  { employeeId: 'EMP001', employeeName: 'トム・デマルコ' },
  { employeeId: 'EMP002', employeeName: 'ロバート・マーチン' },
];

const DEV_SEED_RATES: readonly EmployeeHourlyRateProps[] = [
  { employeeId: 'EMP001', startMonth: '2026-04-01', hourlyRate: 10000 },
  { employeeId: 'EMP001', startMonth: '2026-10-01', hourlyRate: 11000 },
  { employeeId: 'EMP002', startMonth: '2026-04-01', hourlyRate: 10000 },
  { employeeId: 'EMP002', startMonth: '2026-10-01', hourlyRate: 11000 },
];

const DEV_SEED_WORK_HOURS: readonly MonthlyEmployeeWorkHoursProps[] = [
  { contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-08-01', workHours: 160 },
  { contractId: 'CN001', employeeId: 'EMP001', yearMonth: '2026-09-01', workHours: 160 },
  { contractId: 'CN002', employeeId: 'EMP001', yearMonth: '2026-10-01', workHours: 160 },
  { contractId: 'CN002', employeeId: 'EMP001', yearMonth: '2026-11-01', workHours: 160 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-10-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-11-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2026-12-01', workHours: 60 },
  { contractId: 'CN003', employeeId: 'EMP002', yearMonth: '2027-01-01', workHours: 60 },
];

/**
 * 006-employee-hourly-rate 専用デバッグプレイグラウンド（DEV ONLY）
 */
export function EmployeeHourlyRatePlayground() {
  const [operation, setOperation] = useState<OperationName>('list');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.list);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () =>
      new EmployeeHourlyRateQueryService(
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getEmployeeRepository(),
      ),
    [],
  );
  const commandService = useMemo(
    () =>
      new EmployeeHourlyRateService(
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getEmployeeRepository(),
        RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
      ),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const rates = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          storageStatus: RepositoryRegistry.getEmployeeHourlyRateStorageStatus(),
          resolvedRates: rates,
        },
        null,
        2,
      ),
    );
    setStorageStateJson(JSON.stringify(RepositoryRegistry.inspectLocalStorage(), null, 2));
  }, [queryService]);

  useEffect(() => {
    void refreshObservations();
  }, [refreshObservations]);

  const handleOperationChange = (nextOp: OperationName) => {
    setOperation(nextOp);
    setInputJson(DEFAULT_PAYLOADS[nextOp]);
  };

  const handleExecute = async () => {
    try {
      const parsed: Record<string, unknown> = JSON.parse(inputJson) as Record<string, unknown>;
      let output: unknown;
      switch (operation) {
        case 'list':
          output = await queryService.list({
            keyword: typeof parsed['keyword'] === 'string' ? parsed['keyword'] : '',
            employeeId: typeof parsed['employeeId'] === 'string' ? parsed['employeeId'] : undefined,
          });
          break;
        case 'findByKey':
          output = await queryService.findByKey(
            String(parsed['employeeId'] ?? ''),
            String(parsed['startMonth'] ?? ''),
          );
          break;
        case 'register':
          output = await commandService.register({
            employeeId: String(parsed['employeeId'] ?? ''),
            startMonth: String(parsed['startMonth'] ?? ''),
            hourlyRate: Number(parsed['hourlyRate']),
          });
          break;
        case 'update':
          output = await commandService.update({
            employeeId: String(parsed['employeeId'] ?? ''),
            startMonth: String(parsed['startMonth'] ?? ''),
            hourlyRate: Number(parsed['hourlyRate']),
          });
          break;
        case 'delete':
          await commandService.delete({
            employeeId: String(parsed['employeeId'] ?? ''),
            startMonth: String(parsed['startMonth'] ?? ''),
          });
          output = { deleted: true };
          break;
      }
      setResultLog(JSON.stringify({ ok: true, result: output }, null, 2));
    } catch (error) {
      setResultLog(
        JSON.stringify(
          {
            ok: false,
            error: error instanceof Error ? { name: error.name, message: error.message } : error,
          },
          null,
          2,
        ),
      );
    } finally {
      await refreshObservations();
    }
  };

  const handleLoadSeed = async () => {
    RepositoryRegistry.seedEmployees(DEV_SEED_EMPLOYEES, DEV_SEED_RATES, DEV_SEED_WORK_HOURS);
    setResultLog(
      JSON.stringify(
        {
          ok: true,
          action: 'employeeRateSeedLoaded',
          employees: DEV_SEED_EMPLOYEES,
          rates: DEV_SEED_RATES,
        },
        null,
        2,
      ),
    );
    await refreshObservations();
  };

  const handleClearStorage = async () => {
    RepositoryRegistry.clearAll();
    setResultLog(JSON.stringify({ ok: true, action: 'storageCleared' }, null, 2));
    await refreshObservations();
  };

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">006-employee-hourly-rate プレイグラウンド</h1>
          <p className="pf-subtitle">
            社員時間単価管理ユースケースの単体実行・論理従属終了年月日の算出観測・LocalStorage 初期化
          </p>
        </div>
        <div className="pf-actions">
          <button
            type="button"
            className="pf-btn pf-btn-secondary"
            onClick={() => void handleLoadSeed()}
          >
            正本 Seed Data を投入
          </button>
          <button
            type="button"
            className="pf-btn pf-btn-danger"
            onClick={() => void handleClearStorage()}
          >
            LocalStorage をクリア
          </button>
        </div>
      </div>

      <section className="pf-card">
        <div className="pf-form-row" style={{ marginBottom: 12 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="emp-rate-pg-operation">
              実行操作
            </label>
            <select
              id="emp-rate-pg-operation"
              className="pf-input"
              value={operation}
              onChange={(event) => handleOperationChange(event.target.value as OperationName)}
            >
              <option value="list">list (Query)</option>
              <option value="findByKey">findByKey (Query)</option>
              <option value="register">register (Command)</option>
              <option value="update">update (Command)</option>
              <option value="delete">delete (Command)</option>
            </select>
          </div>
          <button
            type="button"
            className="pf-btn pf-btn-primary"
            onClick={() => void handleExecute()}
          >
            実行
          </button>
        </div>

        <div className="pf-field">
          <label className="pf-label" htmlFor="emp-rate-pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="emp-rate-pg-input"
            className="pf-input pf-code"
            rows={6}
            value={inputJson}
            onChange={(event) => setInputJson(event.target.value)}
          />
        </div>
      </section>

      <section className="pf-card">
        <h2 style={{ marginTop: 0, fontSize: '1rem' }}>実行結果</h2>
        <pre className="pf-code" style={{ overflowX: 'auto' }}>
          {resultLog || '（未実行）'}
        </pre>

        <h2 style={{ fontSize: '1rem' }}>リポジトリ最新状態（論理従属算出済み）</h2>
        <pre className="pf-code" style={{ overflowX: 'auto' }}>
          {repoStateJson}
        </pre>

        <h2 style={{ fontSize: '1rem' }}>LocalStorage 生データ観測（effectiveEndDate 非保存を確認）</h2>
        <pre className="pf-code" style={{ overflowX: 'auto' }}>
          {storageStateJson}
        </pre>
      </section>
    </main>
  );
}
