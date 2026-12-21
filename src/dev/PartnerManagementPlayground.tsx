import { useCallback, useEffect, useMemo, useState } from 'react';
import { PartnerListQueryService } from '../application/queries/PartnerListQueryService';
import { PartnerManagementService } from '../application/services/PartnerManagementService';
import type { MemberProps, OrderProps, PartnerProps } from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findById' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '' }, null, 2),
  findById: JSON.stringify({ partnerId: 'BP001' }, null, 2),
  register: JSON.stringify({ partnerName: 'Ｃシステムズ' }, null, 2),
  update: JSON.stringify({ partnerId: 'BP001', partnerName: '株式会社Ａソフトウェア' }, null, 2),
  delete: JSON.stringify({ partnerId: 'BP003' }, null, 2),
};

const DEV_SEED_PARTNERS: readonly PartnerProps[] = [
  { partnerId: 'BP001', partnerName: 'Ａソフトウェア' },
  { partnerId: 'BP002', partnerName: 'Ｂエンジニアリング' },
];

const DEV_SEED_MEMBERS: readonly MemberProps[] = [
  { memberId: 'MEM001', partnerId: 'BP001', memberName: '坂本龍馬' },
  { memberId: 'MEM002', partnerId: 'BP001', memberName: '高杉晋作' },
  { memberId: 'MEM003', partnerId: 'BP002', memberName: '西郷隆盛' },
  { memberId: 'MEM004', partnerId: 'BP001', memberName: '武市半平太' },
  { memberId: 'MEM005', partnerId: 'BP001', memberName: '岡田以蔵' },
];

const DEV_SEED_ORDERS: readonly OrderProps[] = [
  { orderId: 'ORD001', contractId: 'CN001', partnerId: 'BP001', yearMonth: '2026-08-01' },
  { orderId: 'ORD002', contractId: 'CN001', partnerId: 'BP001', yearMonth: '2026-09-01' },
  { orderId: 'ORD003', contractId: 'CN002', partnerId: 'BP001', yearMonth: '2026-10-01' },
  { orderId: 'ORD004', contractId: 'CN002', partnerId: 'BP001', yearMonth: '2026-11-01' },
  { orderId: 'ORD005', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-10-01' },
  { orderId: 'ORD006', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-11-01' },
  { orderId: 'ORD007', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2026-12-01' },
  { orderId: 'ORD008', contractId: 'CN003', partnerId: 'BP002', yearMonth: '2027-01-01' },
];

/**
 * 003-partner-management 専用デバッグプレイグラウンド（DEV ONLY）
 */
export function PartnerManagementPlayground() {
  const [operation, setOperation] = useState<OperationName>('register');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.register);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () => new PartnerListQueryService(RepositoryRegistry.getPartnerRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new PartnerManagementService(
        RepositoryRegistry.getPartnerRepository(),
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getOrderRepository(),
      ),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const partners = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          lastSequence: RepositoryRegistry.getPartnerLastSequence(),
          storageStatus: RepositoryRegistry.getPartnerStorageStatus(),
          partners,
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
          output = await queryService.findById(String(parsed['partnerId'] ?? ''));
          break;
        case 'register':
          output = await commandService.register({
            partnerName: String(parsed['partnerName'] ?? ''),
          });
          break;
        case 'update':
          output = await commandService.update({
            partnerId: String(parsed['partnerId'] ?? ''),
            partnerName: String(parsed['partnerName'] ?? ''),
          });
          break;
        case 'delete':
          await commandService.delete({
            partnerId: String(parsed['partnerId'] ?? ''),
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
    RepositoryRegistry.seedPartners(DEV_SEED_PARTNERS, DEV_SEED_MEMBERS, DEV_SEED_ORDERS);
    setResultLog(
      JSON.stringify(
        { ok: true, action: 'partnerSeedLoaded', partners: DEV_SEED_PARTNERS },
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
          <h1 className="pf-title">003-partner-management プレイグラウンド</h1>
          <p className="pf-subtitle">
            発注先管理ユースケースの単体実行・発注先系正本 Seed Data 投入・LocalStorage 観測と初期化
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
            <label className="pf-label" htmlFor="partner-pg-operation">
              実行操作
            </label>
            <select
              id="partner-pg-operation"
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
          <label className="pf-label" htmlFor="partner-pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="partner-pg-input"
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
