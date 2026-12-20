import { Suspense, lazy } from 'react';
import { ProjectForm } from './infrastructure/ui/ProjectForm';

/**
 * 開発モード（npm run dev）時のみ Dev Portal を読み込み、
 * 本番ビルド（npm run build）時は import.meta.env.DEV === false の静的置換により
 * src/dev/ をツリーシェイキングで完全除外する。
 */
const DevPortalApp = import.meta.env.DEV
  ? lazy(() => import('./dev/DevPortalApp').then((module) => ({ default: module.DevPortalApp })))
  : null;

export function App() {
  if (import.meta.env.DEV && DevPortalApp) {
    return (
      <Suspense fallback={<div className="pf-container">開発ポータルを読み込み中...</div>}>
        <DevPortalApp />
      </Suspense>
    );
  }

  return <ProjectForm />;
}
