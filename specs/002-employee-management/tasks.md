---
description: "S02 (002-employee-management: 社員管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): 社員管理 (S02)

**Input**: `/specs/002-employee-management/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/employee-management.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネント・本番ナビゲーションに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 一覧・検索・登録・ナビゲーション / US2: 更新 / US3: 2参照先チェック付き削除）で独立して実装・テストできるようフェーズ分割している。

---

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: 並列実行可能（異なるファイルであり、未完了タスクへの依存がない）
- **[Story]**: ユーザーストーリーフェーズ内のタスクに必須（`[US1]`, `[US2]`, `[US3]`）。Setup / Foundational / Polish には付与しない
- すべてのタスクに具体的なファイルパスを記載する
- 制約付きフィールド実装タスクには `data-model.md` の `Entity.field` を明示引用する

## Path Conventions

- **Domain**: `src/domain/models/`, `src/domain/repositories/`
- **Application**: `src/application/usecases/`, `src/application/services/`, `src/application/queries/`
- **Infrastructure**: `src/infrastructure/persistence/`, `src/infrastructure/ui/`
- **Dev Portal (隔離)**: `src/dev/`（`import.meta.env.DEV` ガード必須）
- **Tests**: `tests/fixtures/`, `tests/unit/`, `tests/integration/`

---

## Phase 1: Setup (共有スタイル・基盤差分整備)

**Purpose**: `S01` で構築済みのプロジェクト基盤を確認し、本番共通上部ナビゲーションバー用スタイルを追記する

- [X] T001 本番共通上部ナビゲーションバー用スタイルを共通 CSS へ追記する (`src/infrastructure/ui/styles/app.css`)

---

## Phase 2: Foundational (全ストーリー共通の前提基盤)

**Purpose**: 全ユーザーストーリーが依存する `Employee` ドメイン型・エラー定義・リポジトリ契約・永続化実装・`RepositoryRegistry` 拡張・正本 Seed Data フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T002 [P] `.specify/memory/domain-model.md` の Seed Data（`Employee`: `EMP001`/`EMP002`、`EmployeeHourlyRate`: 4件、`MonthlyEmployeeWorkHours`: 8件 — いずれも独立属性のみ）を共通テストフィクスチャへ追加する (`tests/fixtures/seedData.ts`)
- [X] T003 [P] 純粋なデータ契約インターフェース（`EmployeeProps`, `EmployeeHourlyRateProps`, `MonthlyEmployeeWorkHoursProps`）およびドメインエラーコード定数／エラークラス（`EMPLOYEE_ERROR_CODES`, `EmployeeDomainError`）を作成する (`src/domain/models/types.ts`, `src/domain/models/EmployeeErrors.ts`)
- [X] T004 `Employee` 具象エンティティクラス基本構造（`implements EmployeeProps`・全プロパティ `readonly`、`data-model.md` の `Employee.employeeId` 形式検証・`Employee.employeeName` トリミング/長さ検証・`formatEmployeeId`/`parseSequence`/`matchesKeyword`）を作成しバレルファイルへ追加する (`src/domain/models/Employee.ts`, `src/domain/models/index.ts`)
- [X] T005 [P] ドメイン層リポジトリインターフェース（`EmployeeRepository`、および参照専用の `EmployeeHourlyRateRepository`・`MonthlyEmployeeWorkHoursRepository`）を作成しバレルファイルへ追加する (`src/domain/repositories/EmployeeRepository.ts`, `src/domain/repositories/EmployeeHourlyRateRepository.ts`, `src/domain/repositories/MonthlyEmployeeWorkHoursRepository.ts`, `src/domain/repositories/index.ts`)
- [X] T006 [P] ストレージ定数キーを追加し、インメモリ 3 リポジトリ（`data-model.md` の `Employee.employeeId` 単調増加採番カウンタ・削除時カウンタ維持・`EmployeeHourlyRate.employeeId` および `MonthlyEmployeeWorkHours.employeeId` 存在確認対応）を作成する (`src/infrastructure/persistence/storageKeys.ts`, `src/infrastructure/persistence/InMemoryEmployeeRepository.ts`, `src/infrastructure/persistence/InMemoryEmployeeHourlyRateRepository.ts`, `src/infrastructure/persistence/InMemoryMonthlyEmployeeWorkHoursRepository.ts`)
- [X] T007 [P] LocalStorage 3 リポジトリ（単一キー `{ version, lastSequence, items }` アトミック永続化・本番初回0件・`data-model.md` の `Employee.employeeId` 単調増加採番・`EmployeeHourlyRate.employeeId` および `MonthlyEmployeeWorkHours.employeeId` 参照・アクセス例外および破損 JSON / 不正スキーマ検出時の安全フォールバック＆警告状態保持）を作成する (`src/infrastructure/persistence/LocalStorageEmployeeRepository.ts`, `src/infrastructure/persistence/LocalStorageEmployeeHourlyRateRepository.ts`, `src/infrastructure/persistence/LocalStorageMonthlyEmployeeWorkHoursRepository.ts`)
- [X] T008 `RepositoryRegistry` へ `Employee`・`EmployeeHourlyRate`・`MonthlyEmployeeWorkHours` の取得・切替・Seed 投入・クリア・状態観測メソッド（`getProjectStorageStatus` / `getEmployeeStorageStatus`、既存 `getStorageStatus` 後方互換維持）を統合する（他箇所でのリポジトリ直接 `new` 禁止を維持） (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T009 [P] アプリケーション層抽象インターフェース（`EmployeeManagementUseCase`・Command DTOs・`EmployeeListQuery`・`SearchEmployeesCriteria`）を作成しバレルファイルへ追加する (`src/application/usecases/EmployeeManagementUseCase.ts`, `src/application/usecases/EmployeeListQuery.ts`, `src/application/usecases/index.ts`)
- [X] T010 `LocalStorageEmployeeRepository` の初回0件・自動保存/復元・単調増加採番永続化・シード投入時カウンタ同期・採番上限・破損 JSON / アクセス例外フォールバック・2参照リポジトリ復元を検証する結合テストを作成する (`tests/integration/infrastructure/LocalStorageEmployeeRepository.test.ts`)

**Checkpoint**: 基盤準備完了 — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 3: User Story 1 - 社員の一覧参照・部分一致検索と新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済み社員の `employeeId` 昇順一覧表示、`employeeId`/`employeeName` 部分一致リアルタイム検索、同姓同名許容かつ単調増加自動採番による新規登録、本番共通上部ナビゲーションバー（`S01`/`S02`）、および Dev Portal 検証環境を提供する

**Independent Test**: 初回0件表示→新規登録で `EMP001` 採番、Seed Data（`EMP001`/`EMP002`）投入状態で昇順一覧・部分一致検索・新規登録（`EMP003`）・同姓同名即時登録（`EMP004`）・バリデーションエラー拒否、および本番上部ナビゲーションでの `S01` ⇔ `S02` 切替を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T011 [P] [US1] `Employee` ドメイン単体テスト（`data-model.md` の `Employee.employeeId` 形式境界 `EMP001`/`EMP999`/`EMP000`/`EMP1000`・`Employee.employeeName` 前後空白トリム・1/255/256文字境界・`formatEmployeeId`/`parseSequence`・`matchesKeyword` 部分一致判定）を作成する (`tests/unit/domain/Employee.test.ts`)
- [X] T012 [P] [US1] `EmployeeListQueryService` 結合テスト（初回0件・`employeeId` 昇順一覧・単一取得・部分一致検索・大小/全半角区別・検索0件・前後空白トリム・副作用ゼロ確認）を作成する (`tests/integration/application/EmployeeListQueryService.test.ts`)
- [X] T013 [P] [US1] `EmployeeManagementService.register` 結合テスト（初回 `EMP001`・正本 Seed Data からの `EMP003` 自動採番・同姓同名許容・空文字/空白/256文字拒否・採番上限 `EMP999` 超過エラー）を作成する (`tests/integration/application/EmployeeManagementService.test.ts`)
- [X] T014 [P] [US1] `EmployeeForm` UI結合テスト（初期空状態表示・Seed Data 一覧表示・検索欄リアルタイム絞り込み・新規登録・同姓同名即時登録・バリデーションエラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/EmployeeForm.test.tsx`)
- [X] T015 [P] [US1] 本番共通上部ナビゲーションコンポーネント（`AppShell`）の初回 `S01: プロジェクト管理` 表示、`S02: 社員管理` への切替および往復遷移の UI 結合テストを作成する (`tests/integration/ui/AppNavigation.test.tsx`)

### Implementation for User Story 1

- [X] T016 [P] [US1] `EmployeeListQueryService`（`RepositoryRegistry.getEmployeeRepository()` 経由で取得、昇順一覧・単一取得・`Employee.matchesKeyword` による部分一致検索、副作用ゼロ）を実装する (`src/application/queries/EmployeeListQueryService.ts`)
- [X] T017 [US1] `EmployeeManagementService` の `register` メソッド（`RepositoryRegistry` 経由、`nextIdentity()` 単調増加採番、`data-model.md` の `Employee.employeeId`・`Employee.employeeName` 制約検証および同姓同名許容）を実装する (`src/application/services/EmployeeManagementService.ts`)
- [X] T018 [US1] `EmployeeForm` UI コンポーネント（検索欄・`employeeId` 昇順一覧テーブル・新規登録フォーム・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/EmployeeForm.tsx`)
- [X] T019 [US1] 本番共通上部ナビゲーションバーコンポーネント `AppShell`（`S01: プロジェクト管理` / `S02: 社員管理`、初回表示 `S01`、React State ベース画面切替）を新規作成し、`src/App.tsx` から呼び出す（`import.meta.env.DEV` による `src/dev/` 隔離を維持） (`src/infrastructure/ui/AppShell.tsx`, `src/App.tsx`)
- [X] T020 [US1] `DevPortalApp.tsx` へ `S02` 実画面・プレイグラウンド導線を追加し、`002-employee-management` 専用プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・社員系正本 Seed Data 3テーブル投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/EmployeeManagementPlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として一覧・検索・新規登録・本番ナビゲーション・Dev Portal 動作が完了していること

---

## Phase 4: User Story 2 - 社員名の更新 (Priority: P2)

**Goal**: 既存社員の `employeeId` を不変のまま維持しつつ、文字数・空白トリミング制約を検証し、同姓同名も許容して `employeeName` を更新できる

**Independent Test**: `EMP001` の名称更新成功・ID不変確認、`EMP002` と同姓同名への変更許容、空文字/256文字エラー拒否、存在しない `EMP999` への更新エラーを単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T021 [P] [US2] `Employee.withEmployeeName` の不変インスタンス生成・トリミング・バリデーション単体テストを追加する (`tests/unit/domain/Employee.test.ts`)
- [X] T022 [P] [US2] `EmployeeManagementService.update` 結合テスト（名称更新・ID不変・他社員と同姓同名への更新許容・不正名称エラー・存在しないIDエラー `EMPLOYEE_NOT_FOUND`）を追加する (`tests/integration/application/EmployeeManagementService.test.ts`)
- [X] T023 [P] [US2] `EmployeeForm` 編集フロー UI結合テスト（編集モード切替・ID読取専用・名称更新成功・同姓同名更新成功・キャンセル・バリデーションエラー時の状態維持）を追加する (`tests/integration/ui/EmployeeForm.test.tsx`)

### Implementation for User Story 2

- [X] T024 [US2] `Employee.withEmployeeName` および `EmployeeManagementService.update`（`data-model.md` の `Employee.employeeId` 不変・`Employee.employeeName` トリミング/長さ検証および同姓同名許容）を実装する (`src/domain/models/Employee.ts`, `src/application/services/EmployeeManagementService.ts`)
- [X] T025 [US2] `EmployeeForm` へインライン編集UI（`employeeId` 読取専用・保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/EmployeeForm.tsx`, `src/dev/EmployeeManagementPlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 5: User Story 3 - 参照整合性チェック付きの社員削除 (Priority: P3)

**Goal**: `社員時間単価` および `月別案件社員工数` の両方が0件の社員のみ確認ステップ付きで安全に削除し、片方または両方に参照が存在する場合は該当する参照先をすべて明示して削除を拒否し、削除後も単調増加採番を維持する

**Independent Test**: 正本 Seed Data の `EMP001`（両方あり→双方明示拒否）、単価のみあり（単価のみ明示拒否）、工数のみあり（工数のみ明示拒否）、両方0件の `EMP003`（削除成功→次登録 `EMP004` 単調増加）を単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T026 [P] [US3] `Employee.validateDeletable` 単体テスト（両方 `true` で双方明示・単価のみ `true` で単価のみ明示・工数のみ `true` で工数のみ明示・両方 `false` で通過）を追加する (`tests/unit/domain/Employee.test.ts`)
- [X] T027 [P] [US3] `EmployeeManagementService.delete` 結合テスト（正本 Seed Data `EMP001` の双方明示拒否、単価のみ/工数のみ各拒否、未使用 `EMP003` 削除成功→次登録 `EMP004` 単調増加、存在しない `EMP999` 削除エラー `EMPLOYEE_NOT_FOUND`）を追加する (`tests/integration/application/EmployeeManagementService.test.ts`)
- [X] T028 [P] [US3] `EmployeeForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・両方参照あり `EMP001` の双方明示エラー表示・未使用社員削除成功）を追加する (`tests/integration/ui/EmployeeForm.test.tsx`)

### Implementation for User Story 3

- [X] T029 [US3] `Employee.validateDeletable` および `EmployeeManagementService.delete`（`RepositoryRegistry` 経由で `data-model.md` の `EmployeeHourlyRate.employeeId` および `MonthlyEmployeeWorkHours.employeeId` 存在確認を並列取得しドメイン層へ委譲、採番カウンタ維持）を実装する (`src/domain/models/Employee.ts`, `src/application/services/EmployeeManagementService.ts`)
- [X] T030 [US3] `EmployeeForm` へ確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/EmployeeForm.tsx`, `src/dev/EmployeeManagementPlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 6: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・`S01` 回帰含む全テストおよびカバレッジ90%以上・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T031 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T032 全自動テスト（`S01` + `S02`）およびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格および主要ビジネスロジックのカバレッジ90%以上を確認する (`tests/`)
- [X] T033 本番ビルド（`npm run build`）を実行し、`dist/index.html` の単一HTMLバンドル出力および `src/dev/`（`DevPortalApp` / 各プレイグラウンド）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T034 検証手順と実測結果を照合し、必要に応じて `specs/002-employee-management/quickstart.md` を最新化する (`specs/002-employee-management/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: 依存なし — 即開始可能
- **Phase 2 (Foundational)**: Phase 1 完了に依存 — 全ユーザーストーリー（Phase 3〜5）をブロック
- **Phase 3 (US1 / P1)**: Phase 2 完了に依存 — MVP 中核（一覧・検索・登録・本番上部ナビゲーション・Dev Portal）
- **Phase 4 (US2 / P2)**: Phase 3 完了後に実施（`EmployeeForm.tsx` / `EmployeeManagementService.ts` を拡張）
- **Phase 5 (US3 / P3)**: Phase 4 完了後に実施（2参照先削除検証および削除確認UIを追加）
- **Phase 6 (Polish)**: Phase 3〜5 完了に依存

### Parallel Opportunities

- **Phase 2 内**: `T002`, `T003`, `T005`, `T009` は独立ファイルのため並列作成可能。`T006`（InMemory 3種）と `T007`（LocalStorage 3種）も並列実装可能。
- **Phase 3 (US1) 内**: テスト群 `T011`〜`T015` は別ファイルのため並列作成可能。`T016`（QueryService）と `T017`（Service）も並列実装可能。
- **Phase 4 / 5 内**: 各フェーズのテスト追加タスク（`T021`〜`T023`、`T026`〜`T028`）は別ファイルのため並列実行可能。

---

## Parallel Example: User Story 1

```text
# US1 テスト群を並列作成:
T011 [P] [US1] tests/unit/domain/Employee.test.ts
T012 [P] [US1] tests/integration/application/EmployeeListQueryService.test.ts
T013 [P] [US1] tests/integration/application/EmployeeManagementService.test.ts
T014 [P] [US1] tests/integration/ui/EmployeeForm.test.tsx
T015 [P] [US1] tests/integration/ui/AppNavigation.test.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2 → Phase 3)

1. Phase 1（ナビゲーション CSS）と Phase 2（`Employee` ドメイン型・3リポジトリ・`RepositoryRegistry`・Seed Data）を完了する。
2. Phase 3（User Story 1：一覧・検索・新規登録・本番上部ナビゲーション・Dev Portal）をテスト込みで完了する。
3. Phase 4（User Story 2：名称更新）→ Phase 5（User Story 3：2参照先チェック付き削除）を順に積み上げる。
4. Phase 6（型チェック・`S01` 回帰含む全テスト＆カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
