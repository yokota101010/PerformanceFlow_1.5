import { useState } from 'react';
import { AppShell } from '../infrastructure/ui/AppShell';
import { EmployeeForm } from '../infrastructure/ui/EmployeeForm';
import { EmployeeHourlyRateForm } from '../infrastructure/ui/EmployeeHourlyRateForm';
import { MemberForm } from '../infrastructure/ui/MemberForm';
import { PartnerForm } from '../infrastructure/ui/PartnerForm';
import { ProjectForm } from '../infrastructure/ui/ProjectForm';
import { QuarterForm } from '../infrastructure/ui/QuarterForm';
import { EmployeeHourlyRatePlayground } from './EmployeeHourlyRatePlayground';
import { EmployeeManagementPlayground } from './EmployeeManagementPlayground';
import { MemberManagementPlayground } from './MemberManagementPlayground';
import { PartnerManagementPlayground } from './PartnerManagementPlayground';
import { ProjectManagementPlayground } from './ProjectManagementPlayground';
import { QuarterManagementPlayground } from './QuarterManagementPlayground';

type DevRoute =
  | 'portal'
  | 'production-shell'
  | '001-project-management-ui'
  | '001-project-management-playground'
  | '002-employee-management-ui'
  | '002-employee-management-playground'
  | '003-partner-management-ui'
  | '003-partner-management-playground'
  | '004-member-management-ui'
  | '004-member-management-playground'
  | '005-quarter-management-ui'
  | '005-quarter-management-playground'
  | '006-employee-hourly-rate-ui'
  | '006-employee-hourly-rate-playground';

/**
 * 開発専用ポータル（http://localhost:5173/）
 * - 本番ビルド時は import.meta.env.DEV ガードにより完全除外される
 */
export function DevPortalApp() {
  const [route, setRoute] = useState<DevRoute>('portal');

  return (
    <div>
      <nav
        style={{
          backgroundColor: '#0f172a',
          color: '#f8fafc',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <strong>PerformanceFlow Dev Portal (DEV ONLY)</strong>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('portal')}
        >
          メニュー
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('production-shell')}
        >
          本番ナビゲーション確認
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('001-project-management-ui')}
        >
          S01 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('001-project-management-playground')}
        >
          S01 プレイグラウンド
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('002-employee-management-ui')}
        >
          S02 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('002-employee-management-playground')}
        >
          S02 プレイグラウンド
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('003-partner-management-ui')}
        >
          S03 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('003-partner-management-playground')}
        >
          S03 プレイグラウンド
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('004-member-management-ui')}
        >
          S04 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('004-member-management-playground')}
        >
          S04 プレイグラウンド
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('005-quarter-management-ui')}
        >
          S05 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('005-quarter-management-playground')}
        >
          S05 プレイグラウンド
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('006-employee-hourly-rate-ui')}
        >
          S06 実画面
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('006-employee-hourly-rate-playground')}
        >
          S06 プレイグラウンド
        </button>
      </nav>

      {route === 'portal' && (
        <main className="pf-container">
          <section className="pf-card">
            <h1 className="pf-title">開発中ユースケース一覧</h1>
            <p className="pf-subtitle">
              開発モード専用の検証ポータルです。本番ビルド成果物には一切含まれません。
            </p>
            <ul style={{ marginTop: 16, paddingLeft: 20 }}>
              <li style={{ marginBottom: 14 }}>
                <strong>001-project-management（S01: プロジェクト管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('001-project-management-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('001-project-management-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
              <li style={{ marginBottom: 14 }}>
                <strong>002-employee-management（S02: 社員管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('002-employee-management-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('002-employee-management-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
              <li style={{ marginBottom: 14 }}>
                <strong>003-partner-management（S03: 発注先管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('003-partner-management-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('003-partner-management-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
              <li style={{ marginBottom: 14 }}>
                <strong>004-member-management（S04: 要員管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('004-member-management-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('004-member-management-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
              <li style={{ marginBottom: 14 }}>
                <strong>005-quarter-management（S05: 四半期区分マスタ管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('005-quarter-management-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('005-quarter-management-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
              <li style={{ marginBottom: 14 }}>
                <strong>006-employee-hourly-rate（S06: 社員時間単価管理）</strong>
                <div className="pf-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn-primary"
                    onClick={() => setRoute('006-employee-hourly-rate-ui')}
                  >
                    実画面を開く
                  </button>
                  <button
                    type="button"
                    className="pf-btn pf-btn-secondary"
                    onClick={() => setRoute('006-employee-hourly-rate-playground')}
                  >
                    プレイグラウンドを開く
                  </button>
                </div>
              </li>
            </ul>
          </section>
        </main>
      )}

      {route === 'production-shell' && <AppShell />}
      {route === '001-project-management-ui' && <ProjectForm />}
      {route === '001-project-management-playground' && <ProjectManagementPlayground />}
      {route === '002-employee-management-ui' && <EmployeeForm />}
      {route === '002-employee-management-playground' && <EmployeeManagementPlayground />}
      {route === '003-partner-management-ui' && <PartnerForm />}
      {route === '003-partner-management-playground' && <PartnerManagementPlayground />}
      {route === '004-member-management-ui' && <MemberForm />}
      {route === '004-member-management-playground' && <MemberManagementPlayground />}
      {route === '005-quarter-management-ui' && <QuarterForm />}
      {route === '005-quarter-management-playground' && <QuarterManagementPlayground />}
      {route === '006-employee-hourly-rate-ui' && <EmployeeHourlyRateForm />}
      {route === '006-employee-hourly-rate-playground' && <EmployeeHourlyRatePlayground />}
    </div>
  );
}
