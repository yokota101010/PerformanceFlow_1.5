# 技術調査・設計決定記録 (Research): プロジェクト管理 (S01)

**Feature**: `001-project-management` | **Date**: 2026-12-20

本機能（`S01`）は PerformanceFlow における最初の機能であるため、プロジェクト全体の共通技術基盤（ビルド、テスト、永続化、ルーティング、Dev Portal 隔離）および `S01` 固有のドメイン設計に関する意思決定をここで確定する。

---

## Decision 1: ビルド構成と `file://` 直接起動対応

- **Decision**: React 19 + TypeScript（`strict: true`）+ Vite + `vite-plugin-singlefile`（`base: './'`）を採用する。
- **Rationale**: `.specify/memory/constitution.md`（v2.6.0）1.2 節が要求する「`file://` スキームでのブラウザ直接起動（開発サーバー不要）」を満たすため。標準 Vite ビルドの ES Modules 出力は `file://` で CORS エラーとなるが、`vite-plugin-singlefile` により JS/CSS を単一 `dist/index.html` へインライン化することで確実に回避できる。
- **Alternatives considered**:
  - 標準 Vite マルチチャンクビルド: `file://` 直開き時に CORS 制約で起動不可となるため却下。
  - Webpack / Parcel: 設定負荷が高く、憲法 7.2 節の `import.meta.env.DEV` ガードと非整合のため却下。

---

## Decision 2: ルーティング方式と Dev Portal（`src/dev/`）の本番隔離

- **Decision**: 画面切替は React State ベース（必要に応じて `window.location.hash` と同期）を採用し、`BrowserRouter`（History API）は使用しない。開発ポータルおよび `S01` プレイグラウンドは `src/dev/` 配下に隔離し、エントリーポイントで `import.meta.env.DEV` 分岐＋動的インポート（または条件付きロード）により本番ビルドから完全除去する。
- **Rationale**: `file://` 環境では History API のパス書き換えが機能しないため。また、`import.meta.env.DEV` による静的デッドコード除去により、本番バンドル（`dist/index.html`）へ開発用コードやシード投入UIが一切混入しないことを保証できる。
- **Alternatives considered**:
  - React Router (`BrowserRouter`): `file://` で動作不可のため憲法違反（却下）。
  - React Router (`HashRouter`): 現時点（画面切替の簡素さ・依存最小化）では軽量な State/Hash ルーターで十分であり、将来画面数が増えた際も差し替え容易なため依存を最小限に抑える。

---

## Decision 3: テスト基盤とカバレッジ測定

- **Decision**: Vitest + `@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom` + `jsdom` + `@vitest/coverage-v8` を採用する。
- **Rationale**: Vite と設定・TypeScript 解決を共有でき実行が高速。憲法 5.2 節が求める「外部仕様ベースの振る舞い検証」および「主要ビジネスロジックのカバレッジ目安90%以上」を定量計測できる。
- **Alternatives considered**:
  - Jest + ts-jest: Vite の `import.meta.env` や ESM 設定との二重管理が必要になり保守コストが高いため却下。

---

## Decision 4: リポジトリの非同期契約・単調増加ID採番・LocalStorage フォールバック

- **Decision**:
  1. **インターフェース契約**: ドメイン層のリポジトリおよびアプリケーション層の `UseCase` / `Query` は `Promise` ベースの非同期インターフェースとする。
  2. **単調増加採番のアトミック永続化**: `LocalStorageProjectRepository` は単一のストレージキー（`performanceflow:projects`）に `{ version: 1, lastSequence: number, items: ProjectData[] }` 形式でレコード一覧と過去最大発番番号（`lastSequence`）をまとめて保存する。本番初回起動時（キー未存在）は `{ version: 1, lastSequence: 0, items: [] }`（0件）で開始する。
  3. **削除・シード投入時のカウンタ制御**: プロジェクト削除時は `lastSequence` を減算しない（削除済み番号の再利用を防止）。Dev Portal やテストで正本シードデータを投入する際は、投入された最大番号（`PJ001` なら `1`）以上に `lastSequence` を同期する。
  4. **LocalStorage 例外時の安全フォールバック**: `getItem` / `setItem` で `SecurityError` や `QuotaExceededError` 等が発生した場合、リポジトリ内部のインメモリマップへフォールバックしてアプリ継続を可能にしつつ、ストレージフォールバック発生状態（警告情報）を取得・UI通知できるようにする（例外の握りつぶしを防止）。
- **Rationale**: 単一キーにレコードと採番カウンタを同居させることで、両者のズレや不整合を防げる。また、憲法 2.1 節の「リポジトリ契約 `nextIdentity()` による採番解決」および Clarifications（Q1〜Q3）の決定を漏れなく満たす。
- **Alternatives considered**:
  - レコード配列のみ保存して毎回 `max(items) + 1` を計算: 末尾削除後に番号が再利用されてしまい、Clarifications Q3（単調増加・再利用禁止）に反するため却下。
  - 同期リポジトリ契約: 将来的に IndexedDB や外部APIへ拡張する際に全インターフェースの破壊的変更が必要になるため、`Promise` 契約を採用。

---

## Decision 5: 複数集約制約・一意検証のドメイン層カプセル化と `MatterRepository` 最小契約

- **Decision**:
  - `Project` の一意性検証（UQ1：トリミング後完全一致、更新時は自身除外）は `Project.validateUniqueName(candidateName, existingProjects, excludeProjectId?)` としてドメイン層にカプセル化する。
  - 削除時の参照整合チェック（`Matter` が1件でも存在すれば削除不可）は、`Project.validateDeletable(hasRelatedMatters)` としてドメイン層にカプセル化する。
  - アプリケーション層（`ProjectManagementService`）は `RepositoryRegistry.getProjectRepository()` と `RepositoryRegistry.getMatterRepository()` から必要なデータを取得してドメイン側へ渡す「調整役」のみを担う。
  - `S01` 時点で参照専用の最小 `MatterRepository`（`existsByProjectId` / `findByProjectId` およびテスト/Dev Portal 用のシード投入対応）を `InMemory` / `LocalStorage` の両方で実装し、`S08` 案件管理で自然に拡張できる構造にする。
- **Rationale**: 憲法 2.1・2.2 節の「複数集約にまたがるルールもアプリケーションサービスへ直書きせずドメイン層へカプセル化する」「リポジトリの直接 `new` を禁止し `RepositoryRegistry` 経由で取得する」原則に完全適合するため。
- **Alternatives considered**:
  - `ProjectManagementService` 内で直接 `if (exists) throw new Error(...)` を記述: 憲法 2.2 節の禁止事項（ドメインロジックのサービス層露出）に抵触するため却下。

---

## Decision 6: UI スタイリング方針

- **Decision**: 外部 UI ライブラリや重厚な CSS フレームワークは導入せず、CSS カスタムプロパティ（デザイントークン）を用いた素の CSS（`src/infrastructure/ui/styles/`）を採用する。
- **Rationale**: `vite-plugin-singlefile` 出力のファイルサイズを最小に抑えつつ、業務マスタ画面としてクリーンで操作しやすいレイアウト（検索欄・一覧テーブル・登録/編集フォーム・削除確認・エラー/警告バナー）を高速に構築でき、テスト環境（`jsdom`）の互換性も高いため。
- **Alternatives considered**:
  - Tailwind CSS / MUI: 初期セットアップ・ビルド設定の複雑度と単一HTML出力サイズが増えるため、現フェーズでは見送り。
