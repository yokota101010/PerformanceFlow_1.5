import { useCallback, useEffect, useMemo, useState } from 'react';
import { QuarterListQueryService } from '../application/queries/QuarterListQueryService';
import { QuarterManagementService } from '../application/services/QuarterManagementService';
import { DEFAULT_QUARTERS } from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findById' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '' }, null, 2),
  findById: JSON.stringify({ quarterCode: '1Q' }, null, 2),
  register: JSON.stringify(
    {
      quarterCode: '4Q',
      halfYearType: '下期',
      periodLabel: '`YYYY+1` 年1月 ～ `YYYY+1` 年3月',
    },
    null,
    2,
  ),
  update: JSON.stringify(
    {
      quarterCode: '1Q',
      halfYearType: '上期',
      periodLabel: 'YYYY年4月〜6月（第1四半期）',
    },
    null,
    2,
  ),
  delete: JSON.stringify({ quarterCode: '4Q' }, null, 2),
};

/**
 * 005-quarter-management 専用デバッグプレイグラウンド（DEV ONLY）
 */
export function QuarterManagementPlayground() {
  const [operation, setOperation] = useState<OperationName>('list');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.list);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () => new QuarterListQueryService(RepositoryRegistry.getQuarterRepository()),
    [],
  );
  const commandService = useMemo(
    () => new QuarterManagementService(RepositoryRegistry.getQuarterRepository()),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const quarters = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          storageStatus: RepositoryRegistry.getQuarterStorageStatus(),
          quarters,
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
          output = await queryService.findById(String(parsed['quarterCode'] ?? ''));
          break;
        case 'register':
          output = await commandService.register({
            quarterCode: String(parsed['quarterCode'] ?? ''),
            halfYearType: String(parsed['halfYearType'] ?? ''),
            periodLabel: String(parsed['periodLabel'] ?? ''),
          });
          break;
        case 'update':
          output = await commandService.update({
            quarterCode: String(parsed['quarterCode'] ?? ''),
            halfYearType: String(parsed['halfYearType'] ?? ''),
            periodLabel: String(parsed['periodLabel'] ?? ''),
          });
          break;
        case 'delete':
          await commandService.delete({
            quarterCode: String(parsed['quarterCode'] ?? ''),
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
    RepositoryRegistry.seedQuarters(DEFAULT_QUARTERS);
    setResultLog(
      JSON.stringify({ ok: true, action: 'quarterSeedLoaded', quarters: DEFAULT_QUARTERS }, null, 2),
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
          <h1 className="pf-title">005-quarter-management プレイグラウンド</h1>
          <p className="pf-subtitle">
            四半期区分マスタ管理ユースケースの単体実行・標準4件 Seed Data 投入・LocalStorage 観測と初期化
          </p>
        </div>
        <div className="pf-actions">
          <button
            type="button"
            className="pf-btn pf-btn-secondary"
            onClick={() => void handleLoadSeed()}
          >
            標準 4 件を再投入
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
            <label className="pf-label" htmlFor="quarter-pg-operation">
              実行操作
            </label>
            <select
              id="quarter-pg-operation"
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
          <label className="pf-label" htmlFor="quarter-pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="quarter-pg-input"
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
