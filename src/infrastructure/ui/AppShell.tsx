import { useState } from 'react';
import { EmployeeForm } from './EmployeeForm';
import { EmployeeHourlyRateForm } from './EmployeeHourlyRateForm';
import { MemberForm } from './MemberForm';
import { PartnerForm } from './PartnerForm';
import { ProjectForm } from './ProjectForm';
import { QuarterForm } from './QuarterForm';

export type ScreenId = 'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06';

interface ScreenDefinition {
  readonly id: ScreenId;
  readonly label: string;
}

const SCREENS: readonly ScreenDefinition[] = [
  { id: 'S01', label: 'S01: プロジェクト管理' },
  { id: 'S02', label: 'S02: 社員管理' },
  { id: 'S03', label: 'S03: 発注先管理' },
  { id: 'S04', label: 'S04: 要員管理' },
  { id: 'S05', label: 'S05: 四半期区分マスタ管理' },
  { id: 'S06', label: 'S06: 社員時間単価管理' },
] as const;

/**
 * 本番共通シェル（上部ナビゲーションバー＋React State ベースの画面切替）
 * - BrowserRouter（History API）を使用せず file:// 直接起動環境で完全に動作する
 * - 初回表示は S01（プロジェクト管理）
 */
export function AppShell() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('S01');

  return (
    <div>
      <header className="pf-topnav">
        <div className="pf-topnav-brand">PerformanceFlow</div>
        <nav className="pf-topnav-links" aria-label="メインナビゲーション">
          {SCREENS.map((screen) => {
            const isActive = activeScreen === screen.id;
            return (
              <button
                key={screen.id}
                type="button"
                className={isActive ? 'pf-nav-btn pf-nav-btn-active' : 'pf-nav-btn'}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveScreen(screen.id)}
              >
                {screen.label}
              </button>
            );
          })}
        </nav>
      </header>

      {activeScreen === 'S01' && <ProjectForm />}
      {activeScreen === 'S02' && <EmployeeForm />}
      {activeScreen === 'S03' && <PartnerForm />}
      {activeScreen === 'S04' && <MemberForm />}
      {activeScreen === 'S05' && <QuarterForm />}
      {activeScreen === 'S06' && <EmployeeHourlyRateForm />}
    </div>
  );
}
