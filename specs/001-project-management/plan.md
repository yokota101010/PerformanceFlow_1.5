# 実装計画書 (Implementation Plan): プロジェクト管理 (S01)

**Branch**: `001-project-management` | **画面ID**: `S01` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/project-management.ts](./contracts/project-management.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

PerformanceFlow の最上位マスタである `プロジェクト`（`Project`）の登録・一覧参照（部分一致リアルタイム検索含む）・名称更新・参照整合チェック付き削除を提供する `S01` プロジェクト管理画面を、DDD 3層アーキテクチャ（Domain / Application / Infrastructure）およびブラウザ完結型スタンドアローン SPA（React + TypeScript + Vite + `vite-plugin-singlefile` + LocalStorage）として構築する。

本機能はプロジェクト最初の機能であるため、共通プロジェクト基盤（ビルド・テスト・カバレッジ・`RepositoryRegistry`・Dev Portal `src/dev/` の `import.meta.env.DEV` 本番隔離）もあわせて整備する。書き込み系は `ProjectManagementUseCase` / `ProjectManagementService`、読み込み系は `ProjectListQuery` / `ProjectListQueryService` へ分離し、単一集約原則・単調増加ID採番・削除時の `Matter` 参照整合性検証をすべてドメイン層へカプセル化する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.x（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite, `vite-plugin-singlefile`
- **Routing**: React State ベース（必要に応じ `window.location.hash` 同期、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（単一キー `performanceflow:projects` に `{ version, lastSequence, items }` をアトミック保存、初回起動は0件）＋ インメモリ（テスト用）。`RepositoryRegistry` 経由で切替。`LocalStorage` 例外時は内部インメモリへ安全フォールバックしつつ警告状態を通知可能とする
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（自動テスト必須、正本 Seed Data 共通フィクスチャ活用、主要ビジネスロジックのカバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 一覧表示・部分一致リアルタイム検索・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、`Project` の全属性は独立（論理/物理従属なし）、単調増加ID採番（`PJ001`〜`PJ999`・再利用禁止）、名称一意制約（前後トリム後完全一致）、`import.meta.env.DEV` による開発コードの本番ビルド除外
- **Scale/Scope**: 対象画面 `S01`（1画面）、主対象集約 `Project`（最大999件）、参照専用集約 `Matter`（削除時存在確認のみ）

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/` は純粋な TypeScript のみで構成し React・LocalStorage へ一切依存しない。検証・一意判定・削除可否判定を `Project` クラスへ集約。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `ProjectManagementService` は `Project` のみ書き込み、`MatterRepository` は参照専用メソッド（`existsByProjectId`）のみ。一覧・検索は副作用ゼロの `ProjectListQueryService` へ分離。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | `Project` の `projectId`・`projectName` はいずれも独立属性であり永続化対象。論理従属・物理従属は該当なし（将来の他画面向けルールも維持）。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`Project`, `projectId`, `projectName`, `Matter`, `matterId`）、定義域（`PJ001`〜`PJ999`）、UQ1、FK参照整合（`S01`）に完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | 全リポジトリ取得を `RepositoryRegistry` へ一元化。`types.ts`（純粋 interface）・`Project.ts`（`implements ProjectProps`・`readonly`）・`index.ts`（バレル）を分離。エラーコードは `PROJECT_ERROR_CODES` 定数管理。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` に正本 Seed Data（`PJ001` および `AK001`・`AK002`）を定義。単体・結合・UIテストで全FR/AC・境界値を網羅し `@vitest/coverage-v8` で90%以上を確認。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/` に Dev Portal と `001-project-management` プレイグラウンド（引数JSON実行・状態/LocalStorage観測・Seed投入/クリアボタン）を隔離し、`import.meta.env.DEV` ガードで本番ビルドから自動除去。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `vite-plugin-singlefile` + `base: './'` で単一 `dist/index.html` 出力。React State ルーティング採用。`LocalStorage` 例外時のインメモリフォールバック＋警告表示を実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 プロジェクト登録・更新・削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as ProjectForm
  participant App as ProjectManagementService
  participant Domain as Project
  participant ProjRepo as ProjectRepository
  participant MatterRepo as MatterRepository

  User->>UI: 新規登録 / 更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>ProjRepo: findAll および nextIdentity
    App->>Domain: Project.validateUniqueName
    App->>Domain: Project.create
    App->>ProjRepo: save
  else 更新
    App->>ProjRepo: findById および findAll
    App->>Domain: Project.validateUniqueName
    App->>Domain: project.withProjectName
    App->>ProjRepo: save
  else 削除
    App->>ProjRepo: findById
    App->>MatterRepo: existsByProjectId
    App->>Domain: Project.validateDeletable
    App->>ProjRepo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 プロジェクト一覧・部分一致検索（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as ProjectForm
  participant Query as ProjectListQueryService
  participant Domain as Project
  participant ProjRepo as ProjectRepository

  User->>UI: 画面表示 / 検索キーワード入力
  UI->>Query: list(criteria)
  Query->>ProjRepo: findAll
  Query->>Domain: project.matchesKeyword(keyword)
  Query-->>UI: projectId昇順の該当一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/project-management.ts](./contracts/project-management.ts) を参照すること。

- **Domain Models**: `ProjectProps` (`types.ts`), `Project` (`Project.ts`), `ProjectDomainError` (`ProjectErrors.ts`), `MatterProps` (`types.ts`)
- **Domain Repositories**: `ProjectRepository`, `MatterRepository`（参照専用）
- **Application UseCase / Query**: `ProjectManagementUseCase` (`RegisterProjectCommand`, `UpdateProjectCommand`, `DeleteProjectCommand`), `ProjectListQuery` (`SearchProjectsCriteria`)
- **Application Services**: `ProjectManagementService`, `ProjectListQueryService`
- **Infrastructure Persistence**: `RepositoryRegistry`, `InMemoryProjectRepository`, `LocalStorageProjectRepository`, `InMemoryMatterRepository`, `LocalStorageMatterRepository`
- **Infrastructure UI**: `ProjectForm.tsx`（一覧＋検索欄＋登録/編集フォーム＋削除確認＋エラー/フォールバック警告表示）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/001-project-management/
├── spec.md                              # 機能仕様書 (/speckit-specify + /speckit-clarify)
├── plan.md                              # 本実装計画書 (/speckit-plan)
├── research.md                          # Phase 0 調査・技術決定記録
├── data-model.md                        # Phase 1 エンティティ・制約・永続化設計
├── quickstart.md                        # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── project-management.ts            # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                  # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                             # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root)

```text
package.json
tsconfig.json
vite.config.ts                           # base: './' + vite-plugin-singlefile
vitest.config.ts                         # jsdom + @vitest/coverage-v8
index.html

src/
├── main.tsx
├── App.tsx                              # 本番画面エントリー（import.meta.env.DEV で Dev Portal 分岐）
├── domain/
│   ├── models/
│   │   ├── types.ts                     # ProjectProps, MatterProps（純粋な interface のみ）
│   │   ├── ProjectErrors.ts             # PROJECT_ERROR_CODES 定数・ProjectDomainError
│   │   ├── Project.ts                   # Project 具象エンティティクラス（readonly・検証カプセル化）
│   │   └── index.ts                     # バレルファイル
│   ├── value-objects/
│   │   ├── types.ts                     # 将来の値オブジェクト契約用（空ベース）
│   │   └── index.ts
│   └── repositories/
│       ├── ProjectRepository.ts         # ProjectRepository インターフェース
│       ├── MatterRepository.ts          # 参照専用 MatterRepository インターフェース
│       └── index.ts
├── application/
│   ├── usecases/
│   │   ├── ProjectManagementUseCase.ts  # UseCase + Command DTO
│   │   ├── ProjectListQuery.ts          # Query + SearchProjectsCriteria
│   │   └── index.ts
│   ├── services/
│   │   └── ProjectManagementService.ts  # Command 具象実装（単一集約調整役）
│   └── queries/
│       └── ProjectListQueryService.ts   # Query 具象実装（副作用ゼロ・部分一致検索）
├── infrastructure/
│   ├── persistence/
│   │   ├── storageKeys.ts               # LocalStorage キー・バージョン定数
│   │   ├── StorageStatus.ts             # フォールバック状態型定義
│   │   ├── InMemoryProjectRepository.ts
│   │   ├── LocalStorageProjectRepository.ts
│   │   ├── InMemoryMatterRepository.ts
│   │   ├── LocalStorageMatterRepository.ts
│   │   └── RepositoryRegistry.ts        # リポジトリ唯一の取得・環境切替窓口（直接 new 禁止）
│   └── ui/
│       ├── styles/
│       │   └── app.css                  # 軽量デザイントークン CSS
│       └── ProjectForm.tsx              # S01 プロジェクト管理画面（検索・一覧・登録・更新・削除確認）
└── dev/                                 # 開発専用（import.meta.env.DEV により本番ビルド完全除外）
    ├── DevPortalApp.tsx                 # http://localhost:5173/ メニュー・画面切替
    └── ProjectManagementPlayground.tsx  # 001-project-management シミュレータ・Seed投入・LocalStorage観測/リセット

tests/
├── setup.ts                             # @testing-library/jest-dom 初期化
├── fixtures/
│   └── seedData.ts                      # domain-model.md 準拠の正本 Seed Data 共通フィクスチャ
├── unit/
│   └── domain/
│       └── Project.test.ts              # Project 生成・境界値・UQ1・削除可否・検索判定テスト
└── integration/
    ├── application/
    │   ├── ProjectManagementService.test.ts  # 登録/更新/削除・単調増加採番・参照整合・異常系テスト
    │   └── ProjectListQueryService.test.ts   # 一覧昇順・部分一致検索・0件・副作用ゼロテスト
    ├── infrastructure/
    │   └── LocalStorageProjectRepository.test.ts  # 自動保存/復元・単調増加永続化・例外フォールバックテスト
    └── ui/
        └── ProjectForm.test.tsx         # 画面表示・検索・登録・編集・削除確認・エラー表示テスト
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節の DDD 3層構造および 7.2 節の `src/dev/` 隔離構成を採用する。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
