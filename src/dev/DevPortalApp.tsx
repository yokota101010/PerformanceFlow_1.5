import { useState } from 'react';
import { ProjectForm } from '../infrastructure/ui/ProjectForm';
import { ProjectManagementPlayground } from './ProjectManagementPlayground';

type DevRoute = 'portal' | '001-project-management-ui' | '001-project-management-playground';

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
          gap: 12,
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
          onClick={() => setRoute('001-project-management-ui')}
        >
          S01 実画面 (ProjectForm)
        </button>
        <button
          type="button"
          className="pf-btn pf-btn-secondary"
          onClick={() => setRoute('001-project-management-playground')}
        >
          001-project-management プレイグラウンド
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
              <li style={{ marginBottom: 10 }}>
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
            </ul>
          </section>
        </main>
      )}

      {route === '001-project-management-ui' && <ProjectForm />}
      {route === '001-project-management-playground' && <ProjectManagementPlayground />}
    </div>
  );
}
