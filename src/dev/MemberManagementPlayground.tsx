import { useCallback, useEffect, useMemo, useState } from 'react';
import { MemberListQueryService } from '../application/queries/MemberListQueryService';
import { MemberManagementService } from '../application/services/MemberManagementService';
import type {
  MemberMonthlyRateProps,
  MemberProps,
  OrderDetailProps,
  PartnerProps,
} from '../domain/models';
import { RepositoryRegistry } from '../infrastructure/persistence/RepositoryRegistry';

type OperationName = 'list' | 'findById' | 'register' | 'update' | 'delete';

const DEFAULT_PAYLOADS: Record<OperationName, string> = {
  list: JSON.stringify({ keyword: '', partnerId: '' }, null, 2),
  findById: JSON.stringify({ memberId: 'MEM001' }, null, 2),
  register: JSON.stringify({ partnerId: 'BP002', memberName: '大久保利通' }, null, 2),
  update: JSON.stringify({ memberId: 'MEM001', memberName: '坂本龍馬（改訂）' }, null, 2),
  delete: JSON.stringify({ memberId: 'MEM006' }, null, 2),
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

const DEV_SEED_MEMBER_MONTHLY_RATES: readonly MemberMonthlyRateProps[] = [
  { memberId: 'MEM001', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM001', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM002', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM002', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM003', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM003', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM004', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM004', startMonth: '2026-10-01', monthlyRate: 1050000 },
  { memberId: 'MEM005', startMonth: '2026-04-01', monthlyRate: 1000000 },
  { memberId: 'MEM005', startMonth: '2026-10-01', monthlyRate: 1050000 },
];

const DEV_SEED_ORDER_DETAILS: readonly OrderDetailProps[] = [
  { orderId: 'ORD001', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD001', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD001', memberId: 'MEM004', orderManMonths: 0.5 },
  { orderId: 'ORD001', memberId: 'MEM005', orderManMonths: 0.5 },
  { orderId: 'ORD002', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM004', orderManMonths: 1.0 },
  { orderId: 'ORD002', memberId: 'MEM005', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM004', orderManMonths: 1.0 },
  { orderId: 'ORD003', memberId: 'MEM005', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM001', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM002', orderManMonths: 1.0 },
  { orderId: 'ORD004', memberId: 'MEM004', orderManMonths: 0.5 },
  { orderId: 'ORD004', memberId: 'MEM005', orderManMonths: 0.5 },
  { orderId: 'ORD005', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD006', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD007', memberId: 'MEM003', orderManMonths: 0.5 },
  { orderId: 'ORD008', memberId: 'MEM003', orderManMonths: 0.5 },
];

/**
 * 004-member-management 専用デバッグプレイグラウンド（DEV ONLY）
 */
export function MemberManagementPlayground() {
  const [operation, setOperation] = useState<OperationName>('register');
  const [inputJson, setInputJson] = useState<string>(DEFAULT_PAYLOADS.register);
  const [resultLog, setResultLog] = useState<string>('');
  const [repoStateJson, setRepoStateJson] = useState<string>('');
  const [storageStateJson, setStorageStateJson] = useState<string>('');

  const queryService = useMemo(
    () =>
      new MemberListQueryService(
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getPartnerRepository(),
      ),
    [],
  );
  const commandService = useMemo(
    () =>
      new MemberManagementService(
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getPartnerRepository(),
        RepositoryRegistry.getMemberMonthlyRateRepository(),
        RepositoryRegistry.getOrderDetailRepository(),
      ),
    [],
  );

  const refreshObservations = useCallback(async () => {
    const members = await queryService.list();
    setRepoStateJson(
      JSON.stringify(
        {
          lastSequence: RepositoryRegistry.getMemberLastSequence(),
          storageStatus: RepositoryRegistry.getMemberStorageStatus(),
          members,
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
            partnerId: typeof parsed['partnerId'] === 'string' ? parsed['partnerId'] : undefined,
          });
          break;
        case 'findById':
          output = await queryService.findById(String(parsed['memberId'] ?? ''));
          break;
        case 'register':
          output = await commandService.register({
            partnerId: String(parsed['partnerId'] ?? ''),
            memberName: String(parsed['memberName'] ?? ''),
          });
          break;
        case 'update':
          output = await commandService.update({
            memberId: String(parsed['memberId'] ?? ''),
            memberName: String(parsed['memberName'] ?? ''),
          });
          break;
        case 'delete':
          await commandService.delete({
            memberId: String(parsed['memberId'] ?? ''),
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
    RepositoryRegistry.seedMembers(
      DEV_SEED_PARTNERS,
      DEV_SEED_MEMBERS,
      DEV_SEED_MEMBER_MONTHLY_RATES,
      DEV_SEED_ORDER_DETAILS,
    );
    setResultLog(
      JSON.stringify(
        {
          ok: true,
          action: 'memberSeedLoaded',
          partners: DEV_SEED_PARTNERS,
          members: DEV_SEED_MEMBERS,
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
          <h1 className="pf-title">004-member-management プレイグラウンド</h1>
          <p className="pf-subtitle">
            要員管理ユースケースの単体実行・要員系正本 Seed Data 投入・LocalStorage 観測と初期化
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
            <label className="pf-label" htmlFor="member-pg-operation">
              実行操作
            </label>
            <select
              id="member-pg-operation"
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
          <label className="pf-label" htmlFor="member-pg-input">
            入力パラメータ (JSON)
          </label>
          <textarea
            id="member-pg-input"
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
