import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmployeeListQueryService } from '../application/queries/EmployeeListQueryService';
import { EmployeeManagementService } from '../application/services/EmployeeManagementService';
import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MonthlyEmployeeWorkHoursProps,
} from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findById' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '' }, null, 2),
  findById: JSON.stringify({ employeeId: 'EMP001' }, null, 2),
  register: JSON.stringify({ employeeName: 'マーチン・ファウラー' }, null, 2),
  update: JSON.stringify({ employeeId: 'EMP001', employeeName: 'トム・デマルコ（改訂）' }, null, 2),
  delete: JSON.stringify({ employeeId: 'EMP003' }, null, 2),
};

const DEV_SEED_EMPLOYEES: readonly EmployeeProps[] = [
  { employeeId: 'EMP001', employeeName: 'トム・デマルコ' },
  { employeeId: 'EMP002', employeeName: 'ロバート・マーチン' },
];

const DEV_SEED_HOURLY_RATES: readonly EmployeeHourlyRateProps[] = [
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
 * 002-employee-management 専用デバッグプレイグラウンド（DEV ONLY）
 */
export function EmployeeManagementPlayground() {
  const [operation, setOperation] = useState<OperationName>('register');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.register);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () => new EmployeeListQueryService(RepositoryRegistry.getEmployeeRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new EmployeeManagementService(
        RepositoryRegistry.getEmployeeRepository(),
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
      ),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const employees = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          lastSequence: RepositoryRegistry.getEmployeeLastSequence(),
          storageStatus: RepositoryRegistry.getEmployeeStorageStatus(),
          employees,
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
          });
          break;
        case 'findById':
          output = await queryService.findById(String(parsed['employeeId'] ?? ''));
          break;
        case 'register':
          output = await commandService.register({
            employeeName: String(parsed['employeeName'] ?? ''),
          });
          break;
        case 'update':
          output = await commandService.update({
            employeeId: String(parsed['employeeId'] ?? ''),
            employeeName: String(parsed['employeeName'] ?? ''),
          });
          break;
        case 'delete':
          await commandService.delete({
            employeeId: String(parsed['employeeId'] ?? ''),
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
    RepositoryRegistry.seedEmployees(
      DEV_SEED_EMPLOYEES,
      DEV_SEED_HOURLY_RATES,
      DEV_SEED_WORK_HOURS,
    );
    setResultLog(
      JSON.stringify(
        { ok: true, action: 'employeeSeedLoaded', employees: DEV_SEED_EMPLOYEES },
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
          <h1 className="pf-title">002-employee-management プレイグラウンド</h1>
          <p className="pf-subtitle">
            社員管理ユースケースの単体実行・社員系正本 Seed Data 投入・LocalStorage 観測と初期化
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
            <label className="pf-label" htmlFor="emp-pg-operation">
              実行操作
            </label>
            <select
              id="emp-pg-operation"
              className="pf-input"
              value={operation}
              onChange={(event) => handleOperationChange(event.target.value as OperationName)}
            >
              <option value="list">list (Query)</option>
              <option value="findById">findById (Query)</option>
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
          <label className="pf-label" htmlFor="emp-pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="emp-pg-input"
            className="pf-input pf-code"
            rows={5}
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

        <h2 style={{ fontSize: '1rem' }}>リポジトリ最新状態</h2>
        <pre className="pf-code" style={{ overflowX: 'auto' }}>
          {repoStateJson}
        </pre>

        <h2 style={{ fontSize: '1rem' }}>LocalStorage 生データ観測</h2>
        <pre className="pf-code" style={{ overflowX: 'auto' }}>
          {storageStateJson}
        </pre>
      </section>
    </main>
  );
}
