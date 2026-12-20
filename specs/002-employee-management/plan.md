# 実装計画書 (Implementation Plan): 社員管理 (S02)

**Branch**: `002-employee-management` | **画面ID**: `S02` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/employee-management.ts](./contracts/employee-management.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

自社社員マスタである `社員`（`Employee`）の登録・一覧参照（部分一致リアルタイム検索含む）・名称更新・2テーブル参照整合性チェック付き削除を提供する `S02` 社員管理画面を、`S01` で構築済みの DDD 3層アーキテクチャおよびブラウザ完結型 SPA 基盤上へ拡張実装する。

書き込み系を `EmployeeManagementUseCase` / `EmployeeManagementService`、読み込み系を `EmployeeListQuery` / `EmployeeListQueryService` へ分離し、同姓同名の即時許容、単調増加ID採番（`EMP001`〜`EMP999`）、および `社員時間単価`・`月別案件社員工数` の2参照先をすべて明示する削除可否検証を `Employee` ドメインクラスへカプセル化する。あわせて、本番アプリ（`src/App.tsx`）に共通の上部ナビゲーションバー（`S01: プロジェクト管理` / `S02: 社員管理`、初回表示 `S01`）を導入し、Dev Portal（`src/dev/`）にも `S02` 実画面およびプレイグラウンドを追加する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.8（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite 6, `vite-plugin-singlefile`（`S01` で導入済みの共通基盤を再利用）
- **Routing**: React State ベースの上部共通ナビゲーションバー（初回表示 `S01`、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（単一キー `performanceflow:employees` に `{ version, lastSequence, items }` アトミック保存、本番初回0件）＋ インメモリ（テスト用）。`RepositoryRegistry` 経由で一元切替。アクセス例外・破損JSON時はインメモリフォールバック＋警告通知
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（正本 Seed Data 共通フィクスチャ活用、カバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 一覧表示・部分一致リアルタイム検索・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、`Employee` の全属性は独立（論理/物理従属なし）、単調増加ID採番（`EMP001`〜`EMP999`・再利用禁止）、同姓同名許容（警告・確認なし）、削除時は2参照先すべてを明示検証、`import.meta.env.DEV` による `src/dev/` 本番除外
- **Scale/Scope**: 対象画面 `S02`（および本番ナビゲーション `S01`/`S02` 統合）、主対象集約 `Employee`（最大999件）、参照専用集約 `EmployeeHourlyRate` / `MonthlyEmployeeWorkHours`

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/models/Employee.ts` は純粋な TypeScript のみ。2参照先チェックも引数オブジェクトを受け取る `Employee.validateDeletable` へカプセル化。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `EmployeeManagementService` は `Employee` のみ書き込み、`EmployeeHourlyRateRepository` / `MonthlyEmployeeWorkHoursRepository` は参照専用。一覧・検索は `EmployeeListQueryService` へ分離。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | `Employee` の全属性は独立で永続化対象。参照先 Seed Data（`EmployeeHourlyRate`・`MonthlyEmployeeWorkHours`）も論理従属カラムを除外し独立属性のみ投入。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`Employee`, `employeeId`, `employeeName`, `EmployeeHourlyRate`, `MonthlyEmployeeWorkHours`）、定義域（`EMP001`〜`EMP999`）、UQなし（同姓同名許容）、FK参照2種に完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | 全新設リポジトリを `RepositoryRegistry.ts` へ集約。`types.ts`（純粋 interface）・`Employee.ts`（`implements EmployeeProps`）・`index.ts`（バレル）・`EMPLOYEE_ERROR_CODES` 定数管理を徹底。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` に正本 Seed Data（`EMP001`/`EMP002`、単価履歴4件、工数8件の独立属性）を追加。単体・結合・UIテストで全FR/AC・境界値を網羅。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/EmployeeManagementPlayground.tsx` を追加し `DevPortalApp.tsx` から接続。本番ビルドでは `import.meta.env.DEV` ガードにより完全除外。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `src/App.tsx` の共通上部ナビゲーションは React State ベース（`BrowserRouter` 不使用）。`LocalStorageEmployeeRepository` も例外・破損JSON時の安全フォールバックを実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 社員登録・更新・参照整合チェック付き削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as EmployeeForm
  participant App as EmployeeManagementService
  participant Domain as Employee
  participant EmpRepo as EmployeeRepository
  participant RateRepo as EmployeeHourlyRateRepository
  participant WorkRepo as MonthlyEmployeeWorkHoursRepository

  User->>UI: 新規登録 / 更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>EmpRepo: nextIdentity
    App->>Domain: Employee.create
    App->>EmpRepo: save
  else 更新
    App->>EmpRepo: findById
    App->>Domain: employee.withEmployeeName
    App->>EmpRepo: save
  else 削除
    App->>EmpRepo: findById
    App->>RateRepo: existsByEmployeeId
    App->>WorkRepo: existsByEmployeeId
    App->>Domain: Employee.validateDeletable
    App->>EmpRepo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 社員一覧・部分一致検索（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as EmployeeForm
  participant Query as EmployeeListQueryService
  participant Domain as Employee
  participant EmpRepo as EmployeeRepository

  User->>UI: 画面表示 / 検索キーワード入力
  UI->>Query: list(criteria)
  Query->>EmpRepo: findAll
  Query->>Domain: employee.matchesKeyword(keyword)
  Query-->>UI: employeeId昇順の該当一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/employee-management.ts](./contracts/employee-management.ts) を参照すること。

- **Domain Models**: `EmployeeProps`, `EmployeeHourlyRateProps`, `MonthlyEmployeeWorkHoursProps` (`types.ts`), `Employee` (`Employee.ts`), `EmployeeDomainError` / `EMPLOYEE_ERROR_CODES` (`EmployeeErrors.ts`)
- **Domain Repositories**: `EmployeeRepository`, `EmployeeHourlyRateRepository`（参照専用）, `MonthlyEmployeeWorkHoursRepository`（参照専用）
- **Application UseCase / Query**: `EmployeeManagementUseCase`, `EmployeeListQuery`, `EmployeeManagementService`, `EmployeeListQueryService`
- **Infrastructure Persistence**: `InMemoryEmployeeRepository`, `LocalStorageEmployeeRepository`, `InMemoryEmployeeHourlyRateRepository`, `LocalStorageEmployeeHourlyRateRepository`, `InMemoryMonthlyEmployeeWorkHoursRepository`, `LocalStorageMonthlyEmployeeWorkHoursRepository`, `RepositoryRegistry` 拡張
- **Infrastructure UI**: `EmployeeForm.tsx`, `src/App.tsx`（本番共通上部ナビゲーションバー）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/002-employee-management/
├── spec.md                               # 機能仕様書 (/speckit-specify + /speckit-clarify)
├── plan.md                               # 本実装計画書 (/speckit-plan)
├── research.md                           # Phase 0 技術決定記録
├── data-model.md                         # Phase 1 エンティティ・制約・永続化設計
├── quickstart.md                         # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── employee-management.ts            # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                   # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                              # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root — S02 新規・更新ファイル)

```text
src/
├── App.tsx                                                    # [更新] 本番シェル `ProductionApp` 呼び出し（import.meta.env.DEV で DevPortal 分岐）
├── infrastructure/
│   └── ui/
│       └── AppShell.tsx                                       # [新規] 本番共通上部ナビゲーションバー（S01/S02、初回S01、`ProductionApp` としてテスト直接検証可能）
├── domain/
│   ├── models/
│   │   ├── types.ts                                           # [更新] EmployeeProps / Rate / WorkHours Props 追加
│   │   ├── EmployeeErrors.ts                                  # [新規] EMPLOYEE_ERROR_CODES・EmployeeDomainError
│   │   ├── Employee.ts                                        # [新規] Employee 具象エンティティクラス
│   │   └── index.ts                                           # [更新] Employee 関連再エクスポート追加
│   └── repositories/
│       ├── EmployeeRepository.ts                              # [新規]
│       ├── EmployeeHourlyRateRepository.ts                    # [新規] 参照専用
│       ├── MonthlyEmployeeWorkHoursRepository.ts              # [新規] 参照専用
│       └── index.ts                                           # [更新]
├── application/
│   ├── usecases/
│   │   ├── EmployeeManagementUseCase.ts                       # [新規]
│   │   ├── EmployeeListQuery.ts                               # [新規]
│   │   └── index.ts                                           # [更新]
│   ├── services/
│   │   └── EmployeeManagementService.ts                       # [新規]
│   └── queries/
│       └── EmployeeListQueryService.ts                        # [新規]
├── infrastructure/
│   ├── persistence/
│   │   ├── storageKeys.ts                                     # [更新] EMPLOYEES / RATES / WORK_HOURS キー追加
│   │   ├── InMemoryEmployeeRepository.ts                      # [新規]
│   │   ├── LocalStorageEmployeeRepository.ts                  # [新規]
│   │   ├── InMemoryEmployeeHourlyRateRepository.ts            # [新規]
│   │   ├── LocalStorageEmployeeHourlyRateRepository.ts        # [新規]
│   │   ├── InMemoryMonthlyEmployeeWorkHoursRepository.ts      # [新規]
│   │   ├── LocalStorageMonthlyEmployeeWorkHoursRepository.ts  # [新規]
│   │   └── RepositoryRegistry.ts                              # [更新] Employee 関連登録・Seed/クリア対応
│   └── ui/
│       ├── styles/app.css                                     # [更新] 本番ナビゲーションバー用スタイル追記
│       └── EmployeeForm.tsx                                   # [新規] S02 社員管理画面
└── dev/
    ├── DevPortalApp.tsx                                       # [更新] S02 実画面・プレイグラウンド導線追加
    └── EmployeeManagementPlayground.tsx                       # [新規] 002-employee-management プレイグラウンド

tests/
├── fixtures/
│   └── seedData.ts                                            # [更新] SEED_EMPLOYEES / SEED_EMPLOYEE_HOURLY_RATES / SEED_MONTHLY_EMPLOYEE_WORK_HOURS 追加
├── unit/
│   └── domain/
│       └── Employee.test.ts                                   # [新規]
└── integration/
    ├── application/
    │   ├── EmployeeManagementService.test.ts                  # [新規]
    │   └── EmployeeListQueryService.test.ts                   # [新規]
    ├── infrastructure/
    │   └── LocalStorageEmployeeRepository.test.ts             # [新規]
    └── ui/
        ├── EmployeeForm.test.tsx                              # [新規]
        └── AppNavigation.test.tsx                             # [新規] 本番上部ナビゲーション切替テスト
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節および `S01` で確立した DDD 3層・`src/dev/` 隔離構成をそのまま拡張する。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
