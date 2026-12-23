# 実装計画書 (Implementation Plan): 社員時間単価管理 (S06)

**Branch**: `006-employee-hourly-rate` | **画面ID**: `S06` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/employee-hourly-rate.ts](./contracts/employee-hourly-rate.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

自社社員ごとの適用開始年月別・時間単価履歴マスタである `社員時間単価`（`EmployeeHourlyRate`）の登録・一覧参照（論理従属 `終了年月日` のオンデマンド算出・社員名結合・5項目部分一致検索・社員フィルタ含む）・単価更新（複合主キー `(employeeId, startMonth)` 不変）・有効期間内工数存在チェック付き削除（Option B2）を提供する `S06` 社員時間単価管理画面を、`S01`〜`S05` で構築済みの DDD 3層アーキテクチャおよびブラウザ完結型 SPA 基盤上へ拡張実装する。

書き込み系を `EmployeeHourlyRateUseCase` / `EmployeeHourlyRateService`、読み込み系を `EmployeeHourlyRateQuery` / `EmployeeHourlyRateQueryService` へ分離し、複合主キー検証・単価（1以上の正整数）検証・社員 FK 存在検証・うるう年/年跨ぎを含む `終了年月日`（`effectiveEndDate`）のオンデマンド算出（非永続化）・有効期間内 `月別案件社員工数` の削除保護検証を `EmployeeHourlyRate` ドメインクラスへカプセル化する。既存の参照専用 `EmployeeHourlyRateRepository` は S02 契約を後方互換維持したまま完全 CRUD へ拡張し、本番共通シェル（`AppShell.tsx`）に `S06: 社員時間単価管理` を追加、Dev Portal（`src/dev/`）へ `S06` 実画面・プレイグラウンド導線を統合する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.8（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite 6, `vite-plugin-singlefile`（`S01`〜`S05` 共通基盤を再利用）
- **Routing**: React State ベースの上部共通ナビゲーションバー（`AppShell.tsx`、`S01`〜`S06`、初回表示 `S01`、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（既存単一キー `performanceflow:employee-hourly-rates` に `{ version, items }` 形式で独立属性のみアトミック保存・論理従属 `effectiveEndDate` 非永続化・本番初回0件）＋ インメモリ（テスト用）。`RepositoryRegistry` 経由で一元切替。アクセス例外・破損JSON時はインメモリフォールバック＋警告通知
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（正本 Seed Data 共通フィクスチャ活用・論理従属期待値アサーション検証・カバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 全履歴からの `effectiveEndDate` 算出・リアルタイム検索/社員フィルタ・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、論理従属 `effectiveEndDate` の非永続化、複合PK `(employeeId, startMonth)` の登録後不変、UI の `YYYY-MM` → `YYYY-MM-01` 自動正規化（Option A）、単価 1 円以上正整数（Option A）、有効期間内工数あり時の削除拒否（Option B2）、`import.meta.env.DEV` による `src/dev/` 本番除外
- **Scale/Scope**: 対象画面 `S06`（および `AppShell` へ `S06` 追加）、主対象集約 `EmployeeHourlyRate`、参照専用集約 `Employee` / `MonthlyEmployeeWorkHours`

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/models/EmployeeHourlyRate.ts` は純粋な TypeScript のみ。`effectiveEndDate` 導出・FK存在検証・複合PK重複検証・期間内工数削除検証をすべてドメイン層へカプセル化。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `EmployeeHourlyRateService` は `EmployeeHourlyRate` のみ書き込み、`EmployeeRepository` / `MonthlyEmployeeWorkHoursRepository` は参照専用。一覧・終了日算出・検索は `EmployeeHourlyRateQueryService` へ分離。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | 独立属性（`employeeId`, `startMonth`, `hourlyRate`）のみ永続化。論理従属 `effectiveEndDate` は永続化せず、参照時に `resolveEffectivePeriods` で都度算出し Seed Data 期待値と検証。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`EmployeeHourlyRate`, `employeeId`, `startMonth`, `effectiveEndDate`, `hourlyRate`）、導出式、および更新済み `crud-matrix.md`（`MonthlyEmployeeWorkHours: R(検証)`）に完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | 既存 `EmployeeHourlyRateRepository` の拡張を `RepositoryRegistry.ts` へ一元管理。`types.ts`（純粋 interface）・`EmployeeHourlyRate.ts`（`implements EmployeeHourlyRateProps`）・`index.ts`（バレル）・`EMPLOYEE_HOURLY_RATE_ERROR_CODES` 定数管理を徹底。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` の既存 `SEED_EMPLOYEE_HOURLY_RATES` に加え論理従属検証用期待値 `EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES` を追加。うるう年/年跨ぎ・フィルタ時算出・Option B2 削除境界を網羅。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/EmployeeHourlyRatePlayground.tsx` を追加し `DevPortalApp.tsx` から接続。本番ビルドでは `import.meta.env.DEV` ガードにより完全除外。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `AppShell.tsx` への `S06` 追加は React State ベース。`LocalStorageEmployeeHourlyRateRepository` に `StorageStatus` および例外・破損JSON時の安全フォールバックを実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 社員時間単価の登録・単価更新・期間内工数チェック付き削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as EmployeeHourlyRateForm
  participant App as EmployeeHourlyRateService
  participant Domain as EmployeeHourlyRate
  participant EmpRepo as EmployeeRepository
  participant RateRepo as EmployeeHourlyRateRepository
  participant WorkRepo as MonthlyEmployeeWorkHoursRepository

  User->>UI: 新規登録 / 単価更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>Domain: EmployeeHourlyRate.create
    App->>EmpRepo: findById
    App->>Domain: EmployeeHourlyRate.validateEmployeeExists
    App->>RateRepo: findByKey
    App->>Domain: EmployeeHourlyRate.validateNotDuplicate
    App->>RateRepo: save
  else 単価更新_複合PK不変
    App->>RateRepo: findByKey
    App->>Domain: rate.withHourlyRate
    App->>RateRepo: save
  else 削除_OptionB2
    App->>RateRepo: findByKey
    App->>RateRepo: findByEmployeeId
    App->>WorkRepo: findByEmployeeId
    App->>Domain: EmployeeHourlyRate.validateDeletable
    App->>RateRepo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 社員時間単価一覧・論理従属終了日算出・検索/社員フィルタ（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as EmployeeHourlyRateForm
  participant RateQry as EmployeeHourlyRateQueryService
  participant EmpQry as EmployeeListQueryService
  participant RateRepo as EmployeeHourlyRateRepository
  participant EmpRepo as EmployeeRepository
  participant Domain as EmployeeHourlyRate

  User->>UI: 画面表示 / キーワード入力 / 社員フィルタ選択
  UI->>EmpQry: list
  EmpQry->>EmpRepo: findAll
  EmpQry-->>UI: 選択肢用の社員一覧返却
  UI->>RateQry: list
  RateQry->>RateRepo: findAll
  RateQry->>EmpRepo: findAll
  RateQry->>Domain: EmployeeHourlyRate.resolveEffectivePeriods
  RateQry->>Domain: EmployeeHourlyRate.matchesCriteria
  RateQry-->>UI: 社員名および算出済終了年月日付き一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/employee-hourly-rate.ts](./contracts/employee-hourly-rate.ts) を参照すること。

- **Domain Models**: `EmployeeHourlyRateProps`（既存）, `ResolvedEmployeeHourlyRate`（`types.ts` へ追加）, `EmployeeHourlyRate`（`EmployeeHourlyRate.ts`）, `EmployeeHourlyRateDomainError` / `EMPLOYEE_HOURLY_RATE_ERROR_CODES`（`EmployeeHourlyRateErrors.ts`）
- **Domain Repositories**: `EmployeeHourlyRateRepository`（S02 互換維持＋CRUD 拡張）, `EmployeeRepository`（既存利用）, `MonthlyEmployeeWorkHoursRepository`（既存利用）
- **Application UseCase / Query**: `EmployeeHourlyRateUseCase`, `EmployeeHourlyRateQuery`, `EmployeeHourlyRateService`, `EmployeeHourlyRateQueryService`（既存 `EmployeeListQueryService` も UI で再利用）
- **Infrastructure Persistence**: `InMemoryEmployeeHourlyRateRepository` / `LocalStorageEmployeeHourlyRateRepository`（CRUD・複合キー管理・`StorageStatus`・破損耐性拡張）, `RepositoryRegistry` 拡張（`getEmployeeHourlyRateStorageStatus` 追加）
- **Infrastructure UI**: `EmployeeHourlyRateForm.tsx`, `AppShell.tsx`（`S06` ナビゲーション追加）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/006-employee-hourly-rate/
├── spec.md                               # 機能仕様書 (/speckit-specify, /speckit-clarify)
├── plan.md                               # 本実装計画書 (/speckit-plan)
├── research.md                           # Phase 0 技術決定記録
├── data-model.md                         # Phase 1 エンティティ・論理従属・永続化設計
├── quickstart.md                         # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── employee-hourly-rate.ts           # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                   # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                              # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root — S06 新規・更新ファイル)

```text
src/
├── domain/
│   ├── models/
│   │   ├── types.ts                                     # [更新] ResolvedEmployeeHourlyRate 追加
│   │   ├── EmployeeHourlyRateErrors.ts                  # [新規] EMPLOYEE_HOURLY_RATE_ERROR_CODES・エラークラス
│   │   ├── EmployeeHourlyRate.ts                        # [新規] 具象エンティティ・終了日算出・削除検証
│   │   └── index.ts                                     # [更新] EmployeeHourlyRate 関連再エクスポート追加
│   └── repositories/
│       └── EmployeeHourlyRateRepository.ts              # [更新] S02 互換維持しつつ完全 CRUD 契約へ拡張
├── application/
│   ├── usecases/
│   │   ├── EmployeeHourlyRateUseCase.ts                 # [新規]
│   │   ├── EmployeeHourlyRateQuery.ts                   # [新規]
│   │   └── index.ts                                     # [更新]
│   ├── services/
│   │   └── EmployeeHourlyRateService.ts                 # [新規]
│   └── queries/
│       └── EmployeeHourlyRateQueryService.ts            # [新規]
├── infrastructure/
│   ├── persistence/
│   │   ├── InMemoryEmployeeHourlyRateRepository.ts      # [更新] 複合キー CRUD・S02 互換拡張
│   │   ├── LocalStorageEmployeeHourlyRateRepository.ts  # [更新] 複合キー CRUD・StorageStatus・破損耐性拡張
│   │   └── RepositoryRegistry.ts                        # [更新] getEmployeeHourlyRateStorageStatus 追加
│   └── ui/
│       ├── AppShell.tsx                                 # [更新] S06: 社員時間単価管理をナビゲーションへ追加
│       └── EmployeeHourlyRateForm.tsx                   # [新規] S06 社員時間単価管理画面
└── dev/
    ├── DevPortalApp.tsx                                 # [更新] S06 実画面・プレイグラウンド導線追加
    └── EmployeeHourlyRatePlayground.tsx                 # [新規] 006-employee-hourly-rate プレイグラウンド

tests/
├── fixtures/
│   └── seedData.ts                                      # [更新] EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES 追加
├── unit/
│   └── domain/
│       └── EmployeeHourlyRate.test.ts                   # [新規]
└── integration/
    ├── application/
    │   ├── EmployeeHourlyRateService.test.ts            # [新規]
    │   └── EmployeeHourlyRateQueryService.test.ts       # [新規]
    ├── infrastructure/
    │   └── LocalStorageEmployeeHourlyRateRepository.test.ts # [新規]
    └── ui/
        ├── EmployeeHourlyRateForm.test.tsx              # [新規]
        └── AppNavigation.test.tsx                       # [更新] S01〜S06 切替検証追加
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節および `S01`〜`S05` で確立した DDD 3層・`AppShell`・`src/dev/` 隔離構成を拡張し、S02 で先行作成した `EmployeeHourlyRateRepository` を後方互換性を保ちつつ完全 CRUD へ発展させる。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
