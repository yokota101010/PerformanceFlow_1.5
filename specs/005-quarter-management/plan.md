# 実装計画書 (Implementation Plan): 四半期区分マスタ管理 (S05)

**Branch**: `005-quarter-management` | **画面ID**: `S05` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/quarter-management.ts](./contracts/quarter-management.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

会計年度の四半期区分マスタである `四半期区分`（`Quarter`：`1Q`〜`4Q`、上期/下期の `期区分`、表示用テンプレートの `期間`）の登録・一覧参照（3項目部分一致リアルタイム検索含む）・更新・確認ステップ付き削除を提供する `S05` 四半期区分マスタ管理画面を、`S01`〜`S04` で構築済みの DDD 3層アーキテクチャおよびブラウザ完結型 SPA 基盤上へ拡張実装する。

書き込み系を `QuarterManagementUseCase` / `QuarterManagementService`、読み込み系を `QuarterListQuery` / `QuarterListQueryService` へ分離し、自然キー（`'1Q' | '2Q' | '3Q' | '4Q'`）の定義域検証、`1Q`/`2Q`＝`上期`・`3Q`/`4Q`＝`下期` の整合性制約（Option A）、主キー重複検証、および標準 4 件定数（`DEFAULT_QUARTERS`）を `Quarter` ドメインクラスへカプセル化する。本番用 `LocalStorageQuarterRepository` はキー未存在時（初回起動時）のみ標準 4 件を自動初期投入・永続化し、明示的全件削除後の空状態（`items: []`）を尊重する（Option B）。あわせて、本番共通シェル（`AppShell.tsx`）に `S05: 四半期区分マスタ管理` を追加し、Dev Portal（`src/dev/`）へ `S05` 実画面・プレイグラウンド導線を統合する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.8（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite 6, `vite-plugin-singlefile`（`S01`〜`S04` 共通基盤を再利用）
- **Routing**: React State ベースの上部共通ナビゲーションバー（`AppShell.tsx`、`S01`〜`S05`、初回表示 `S01`、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（単一キー `performanceflow:quarters` に `{ version, items }` アトミック保存。キー未存在の本番初回起動時のみ標準 4 件 `1Q`〜`4Q` を自動初期投入・永続化、明示的全件削除後の空配列はそのまま保持）＋ インメモリ（テスト用・0 件開始）。`RepositoryRegistry` 経由で一元切替。アクセス例外・破損JSON時はインメモリフォールバック＋警告通知
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（正本 Seed Data 共通フィクスチャ活用、カバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 一覧表示・部分一致リアルタイム検索・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、`Quarter` の全属性は独立、自然キー（`'1Q' | '2Q' | '3Q' | '4Q'`・PK不変・重複禁止・削除後再登録可）、`1Q`/`2Q`＝`上期`・`3Q`/`4Q`＝`下期` の整合性制約、`import.meta.env.DEV` による `src/dev/` 本番除外
- **Scale/Scope**: 対象画面 `S05`（および `AppShell` へ `S05` 追加）、主対象集約 `Quarter`（最大4件）、参照専用集約なし

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/models/Quarter.ts` は純粋な TypeScript のみ。区分・期区分の定義域検証、整合性制約（Option A）、PK 重複検証、標準 4 件定数 `DEFAULT_QUARTERS` をすべてドメイン層へカプセル化。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `QuarterManagementService` は `Quarter` のみ書き込み。一覧・検索・単一取得は `QuarterListQueryService` へ分離（副作用なし）。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | `Quarter` の全 3 属性（`quarterCode`, `halfYearType`, `periodLabel`）は独立属性であり永続化対象。論理従属・物理従属なし。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`Quarter`, `quarterCode`, `halfYearType`, `periodLabel`, `QuarterRepository`）、定義域（`'1Q'〜'4Q'`, `'上期'|'下期'`）、参照専用集約なしに完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | `QuarterRepository` の具象実装を `RepositoryRegistry.ts` へ一元登録。`types.ts`（純粋 interface）・`Quarter.ts`（`implements QuarterProps`）・`index.ts`（バレル）・`QUARTER_ERROR_CODES` 定数管理を徹底。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` に `SEED_QUARTERS`（4件）を追加。単体・結合・LocalStorage・UIテストで全FR/AC・整合性制約・初回自動投入・全件削除後空保持を網羅。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/QuarterManagementPlayground.tsx` を追加し `DevPortalApp.tsx` から接続。本番ビルドでは `import.meta.env.DEV` ガードにより完全除外。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `AppShell.tsx` への `S05` 追加は React State ベース。`LocalStorageQuarterRepository` は例外・破損JSON時の安全フォールバックを実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 四半期区分登録・更新・削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as QuarterForm
  participant App as QuarterManagementService
  participant Domain as Quarter
  participant Repo as QuarterRepository

  User->>UI: 新規登録 / 更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>Domain: Quarter.create
    App->>Repo: findById
    App->>Domain: Quarter.validateNotDuplicate
    App->>Repo: save
  else 更新_PK不変
    App->>Repo: findById
    App->>Domain: quarter.withDetails
    App->>Repo: save
  else 削除
    App->>Repo: findById
    App->>Repo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 四半期区分一覧・部分一致検索（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as QuarterForm
  participant Query as QuarterListQueryService
  participant Repo as QuarterRepository
  participant Domain as Quarter

  User->>UI: 画面表示 / 検索キーワード入力
  UI->>Query: list
  Query->>Repo: findAll
  Query->>Domain: quarter.matchesKeyword
  Query-->>UI: 1Q〜4Q昇順の該当一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/quarter-management.ts](./contracts/quarter-management.ts) を参照すること。

- **Domain Models**: `QuarterCode`, `HalfYearType`, `QuarterProps` (`types.ts`), `Quarter` / `DEFAULT_QUARTERS` / `QUARTER_CONSTRAINTS` (`Quarter.ts`), `QuarterDomainError` / `QUARTER_ERROR_CODES` (`QuarterErrors.ts`)
- **Domain Repositories**: `QuarterRepository`
- **Application UseCase / Query**: `QuarterManagementUseCase`, `QuarterListQuery`, `QuarterManagementService`, `QuarterListQueryService`
- **Infrastructure Persistence**: `InMemoryQuarterRepository`, `LocalStorageQuarterRepository`（初回自動投入 4 件・明示的全件削除後 0 件保持）, `RepositoryRegistry` 拡張
- **Infrastructure UI**: `QuarterForm.tsx`, `AppShell.tsx`（`S05` ナビゲーション追加）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/005-quarter-management/
├── spec.md                               # 機能仕様書 (/speckit-specify, /speckit-clarify)
├── plan.md                               # 本実装計画書 (/speckit-plan)
├── research.md                           # Phase 0 技術決定記録
├── data-model.md                         # Phase 1 エンティティ・制約・永続化設計
├── quickstart.md                         # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── quarter-management.ts             # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                   # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                              # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root — S05 新規・更新ファイル)

```text
src/
├── domain/
│   ├── models/
│   │   ├── types.ts                                     # [更新] QuarterCode / HalfYearType / QuarterProps 追加
│   │   ├── QuarterErrors.ts                             # [新規] QUARTER_ERROR_CODES・QuarterDomainError
│   │   ├── Quarter.ts                                   # [新規] Quarter 具象エンティティクラス・DEFAULT_QUARTERS
│   │   └── index.ts                                     # [更新] Quarter 関連再エクスポート追加
│   └── repositories/
│       ├── QuarterRepository.ts                         # [新規]
│       └── index.ts                                     # [更新]
├── application/
│   ├── usecases/
│   │   ├── QuarterManagementUseCase.ts                  # [新規]
│   │   ├── QuarterListQuery.ts                          # [新規]
│   │   └── index.ts                                     # [更新]
│   ├── services/
│   │   └── QuarterManagementService.ts                  # [新規]
│   └── queries/
│       └── QuarterListQueryService.ts                   # [新規]
├── infrastructure/
│   ├── persistence/
│   │   ├── storageKeys.ts                               # [更新] QUARTERS キー追加
│   │   ├── InMemoryQuarterRepository.ts                 # [新規]
│   │   ├── LocalStorageQuarterRepository.ts             # [新規] 初回標準4件自動投入・空保持・フォールバック
│   │   └── RepositoryRegistry.ts                        # [更新] Quarter 登録・seedQuarters・状態観測追加
│   └── ui/
│       ├── AppShell.tsx                                 # [更新] S05: 四半期区分マスタ管理をナビゲーションへ追加
│       └── QuarterForm.tsx                              # [新規] S05 四半期区分マスタ管理画面
└── dev/
    ├── DevPortalApp.tsx                                 # [更新] S05 実画面・プレイグラウンド導線追加
    └── QuarterManagementPlayground.tsx                  # [新規] 005-quarter-management プレイグラウンド

tests/
├── fixtures/
│   └── seedData.ts                                      # [更新] SEED_QUARTERS 追加
├── unit/
│   └── domain/
│       └── Quarter.test.ts                              # [新規]
└── integration/
    ├── application/
    │   ├── QuarterManagementService.test.ts             # [新規]
    │   └── QuarterListQueryService.test.ts              # [新規]
    ├── infrastructure/
    │   └── LocalStorageQuarterRepository.test.ts        # [新規]
    └── ui/
        ├── QuarterForm.test.tsx                         # [新規]
        └── AppNavigation.test.tsx                       # [更新] S01〜S05 切替検証追加
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節および `S01`〜`S04` で確立した DDD 3層・`AppShell`・`src/dev/` 隔離構成をそのまま拡張する。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
