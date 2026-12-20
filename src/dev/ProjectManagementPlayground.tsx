import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProjectListQueryService } from '../application/queries/ProjectListQueryService';
import { ProjectManagementService } from '../application/services/ProjectManagementService';
import type { MatterProps, ProjectProps } from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findById' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '' }, null, 2),
  findById: JSON.stringify({ projectId: 'PJ001' }, null, 2),
  register: JSON.stringify({ projectName: '新規プロジェクト' }, null, 2),
  update: JSON.stringify(
    { projectId: 'PJ001', projectName: '次世代基幹システム刷新プロジェクト（改）' },
    null,
    2,
  ),
  delete: JSON.stringify({ projectId: 'PJ002' }, null, 2),
};

const DEV_SEED_PROJECTS: readonly ProjectProps[] = [
  { projectId: 'PJ001', projectName: '次世代基幹システム刷新プロジェクト' },
];

const DEV_SEED_MATTERS: readonly MatterProps[] = [
  {
    projectId: 'PJ001',
    matterId: 'AK001',
    matterName: 'クラウド基盤構築・データ移行',
    startDate: '2026-08-15',
    endDate: '2026-11-15',
  },
  {
    projectId: 'PJ001',
    matterId: 'AK002',
    matterName: '会計連携モジュール開発',
    startDate: '2026-10-13',
    endDate: '2027-01-31',
  },
];

/**
 * 001-project-management 専用デバッグプレイグラウンド（DEV ONLY）
 * - 入力エリア（JSON引数）、実行トリガー、出力エリア（戻り値・リポジトリ状態・LocalStorage観測・Seed投入/クリア）を提供
 */
export function ProjectManagementPlayground() {
  const [operation, setOperation] = useState<OperationName>('register');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.register);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () => new ProjectListQueryService(RepositoryRegistry.getProjectRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new ProjectManagementService(
        RepositoryRegistry.getProjectRepository(),
        RepositoryRegistry.getMatterRepository(),
      ),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const projects = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          lastSequence: RepositoryRegistry.getProjectLastSequence(),
          storageStatus: RepositoryRegistry.getStorageStatus(),
          projects,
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
          output = await queryService.findById(String(parsed['projectId'] ?? ''));
          break;
        case 'register':
          output = await commandService.register({
            projectName: String(parsed['projectName'] ?? ''),
          });
          break;
        case 'update':
          output = await commandService.update({
            projectId: String(parsed['projectId'] ?? ''),
            projectName: String(parsed['projectName'] ?? ''),
          });
          break;
        case 'delete':
          await commandService.delete({
            projectId: String(parsed['projectId'] ?? ''),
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
    RepositoryRegistry.seed(DEV_SEED_PROJECTS, DEV_SEED_MATTERS);
    setResultLog(
      JSON.stringify({ ok: true, action: 'seedLoaded', projects: DEV_SEED_PROJECTS }, null, 2),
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
          <h1 className="pf-title">001-project-management プレイグラウンド</h1>
          <p className="pf-subtitle">
            ユースケース単体実行・正本 Seed Data 投入・LocalStorage 観測と初期化を行うデバッグ画面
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
            <label className="pf-label" htmlFor="pg-operation">
              実行操作
            </label>
            <select
              id="pg-operation"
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
          <label className="pf-label" htmlFor="pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="pg-input"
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
