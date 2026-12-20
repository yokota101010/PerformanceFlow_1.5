import { useState } from 'react';
import { AppShell } from '../infrastructure/ui/AppShell';
import { EmployeeForm } from '../infrastructure/ui/EmployeeForm';
import { ProjectForm } from '../infrastructure/ui/ProjectForm';
import { EmployeeManagementPlayground } from './EmployeeManagementPlayground';
import { ProjectManagementPlayground } from './ProjectManagementPlayground';

type DevRoute =
  | 'portal'
  | 'production-shell'
  | '001-project-management-ui'
  | '001-project-management-playground'
  | '002-employee-management-ui'
  | '002-employee-management-playground';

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
            </ul>
          </section>
        </main>
      )}

      {route === 'production-shell' && <AppShell />}
      {route === '001-project-management-ui' && <ProjectForm />}
      {route === '001-project-management-playground' && <ProjectManagementPlayground />}
      {route === '002-employee-management-ui' && <EmployeeForm />}
      {route === '002-employee-management-playground' && <EmployeeManagementPlayground />}
    </div>
  );
}
