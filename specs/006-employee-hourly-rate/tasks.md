---
description: "S06 (006-employee-hourly-rate: 社員時間単価管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): 社員時間単価管理 (S06)

**Input**: `/specs/006-employee-hourly-rate/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/employee-hourly-rate.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネント・本番ナビゲーションに対して自動テスト（正本 Seed Data 活用・論理従属 `effectiveEndDate` 期待値アサーション検証・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 一覧/終了年月日算出・検索/社員フィルタ・新規登録・ナビゲーション / US2: 単価更新〔複合PK不変〕 / US3: 有効期間内工数チェック付き削除〔Option B2〕＆終了日再算出）で独立して実装・テストできるようフェーズ分割している。

---

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: 並列実行可能（異なるファイルであり、未完了タスクへの依存がない）
- **[Story]**: ユーザーストーリーフェーズ内のタスクに必須（`[US1]`, `[US2]`, `[US3]`）。Foundational / Polish には付与しない
- すべてのタスクに具体的なファイルパスを記載する
- 制約付きフィールド実装タスクには `data-model.md` の `Entity.field` を明示引用する

## Path Conventions

- **Domain**: `src/domain/models/`, `src/domain/repositories/`
- **Application**: `src/application/usecases/`, `src/application/services/`, `src/application/queries/`
- **Infrastructure**: `src/infrastructure/persistence/`, `src/infrastructure/ui/`
- **Dev Portal (隔離)**: `src/dev/`（`import.meta.env.DEV` ガード必須）
- **Tests**: `tests/fixtures/`, `tests/unit/`, `tests/integration/`

---

## Phase 1: Setup & Foundational (全ストーリー共通の前提基盤)

**Purpose**: `S01`〜`S05` 構築済み基盤上で、全ユーザーストーリーが依存する `EmployeeHourlyRate` ドメイン型・エラー定義・論理従属算出ロジック・既存 `EmployeeHourlyRateRepository` の後方互換 CRUD 拡張・`RepositoryRegistry` 拡張・論理従属アサーション期待値フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T001 [P] `.specify/memory/domain-model.md` の `社員時間単価` Seed Data に基づく論理従属アサーション期待値（`EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES` — 非永続化・検証専用）を共通テストフィクスチャへ追加する (`tests/fixtures/seedData.ts`)
- [X] T002 [P] 純粋なデータ契約インターフェース（`ResolvedEmployeeHourlyRate`）およびドメインエラーコード定数／エラークラス（`EMPLOYEE_HOURLY_RATE_ERROR_CODES`, `EmployeeHourlyRateDomainError`）を作成する (`src/domain/models/types.ts`, `src/domain/models/EmployeeHourlyRateErrors.ts`)
- [X] T003 `EmployeeHourlyRate` 具象エンティティクラス基本構造（`implements EmployeeHourlyRateProps`・全プロパティ `readonly`、`data-model.md` の `EmployeeHourlyRate.employeeId`・`EmployeeHourlyRate.startMonth`・`EmployeeHourlyRate.hourlyRate` 制約検証、`validateEmployeeExists`・`validateNotDuplicate`・論理従属 `EmployeeHourlyRate.effectiveEndDate` 算出〔`previousDayOfMonthStart` / `resolveEffectivePeriods`〕・`compare`・`matchesCriteria`）を作成しバレルファイルへ追加する (`src/domain/models/EmployeeHourlyRate.ts`, `src/domain/models/index.ts`)
- [X] T004 [P] 既存 `EmployeeHourlyRateRepository` を S02 互換維持（`existsByEmployeeId` / `findByEmployeeId`）のまま複合主キー完全 CRUD 契約（`findAll` / `findByKey` / `save` / `delete`）へ拡張する (`src/domain/repositories/EmployeeHourlyRateRepository.ts`)
- [X] T005 [P] `InMemoryEmployeeHourlyRateRepository` を複合主キー `(employeeId, startMonth)` の完全 CRUD・`employeeId` / `startMonth` 昇順返却・S02 互換維持へ拡張する (`src/infrastructure/persistence/InMemoryEmployeeHourlyRateRepository.ts`)
- [X] T006 [P] `LocalStorageEmployeeHourlyRateRepository` を複合主キー完全 CRUD・独立属性のみ永続化（論理従属 `EmployeeHourlyRate.effectiveEndDate` 非永続化）・S02 保存形式互換・本番初回0件・アクセス例外および破損 JSON / 不正スキーマ検出時の安全フォールバック＆警告状態保持へ拡張する (`src/infrastructure/persistence/LocalStorageEmployeeHourlyRateRepository.ts`)
- [X] T007 `RepositoryRegistry` へ `getEmployeeHourlyRateStorageStatus` を追加し、既存 `seedEmployees` / `clearAll` / `inspectLocalStorage` との整合を確認する（他箇所でのリポジトリ直接 `new` 禁止を維持） (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T008 [P] アプリケーション層抽象インターフェース（`EmployeeHourlyRateUseCase`・Command DTOs・`EmployeeHourlyRateQuery`・`EmployeeHourlyRateListItem`・`SearchEmployeeHourlyRatesCriteria`）を作成しバレルファイルへ追加する (`src/application/usecases/EmployeeHourlyRateUseCase.ts`, `src/application/usecases/EmployeeHourlyRateQuery.ts`, `src/application/usecases/index.ts`)
- [X] T009 `LocalStorageEmployeeHourlyRateRepository` の初回0件・独立属性のみの自動保存/復元（`effectiveEndDate` 非保存検証）・複合キー上書き/削除・破損 JSON / 不正スキーマ / アクセス例外フォールバック・S02 互換メソッドを検証する結合テストを作成する (`tests/integration/infrastructure/LocalStorageEmployeeHourlyRateRepository.test.ts`)

**Checkpoint**: 基盤準備完了（S01〜S05 既存テスト回帰なし） — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 2: User Story 1 - 社員時間単価の一覧参照（終了年月日自動算出）・検索/フィルタと新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済み社員時間単価の `employeeId`・`startMonth` 昇順一覧表示（論理従属 `effectiveEndDate` の全履歴基準オンデマンド算出＋社員名結合）、5項目部分一致検索＋社員フィルタ、社員 FK 存在検証かつ複合 PK 重複検証を伴う新規登録（UI は `YYYY-MM` → `YYYY-MM-01` 自動正規化、社員 0 件時登録不可案内）、本番上部ナビゲーション（`S06` 追加）、および Dev Portal 検証環境を提供する

**Independent Test**: 社員0件案内、正本 Seed Data 投入状態で `effectiveEndDate` が期待値（`2026-09-30` / `9999-12-31`）と完全一致すること、中間挿入（`2026-07-01`）で直前行終了日が `2026-06-30` へ自動再算出されること、検索/フィルタ絞り込み時も終了日が歪まないこと、複合PK重複・不在社員ID・不正日付・0以下/小数単価拒否、および `AppShell` の `S01`〜`S06` 切替を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T010 [P] [US1] `EmployeeHourlyRate` ドメイン単体テスト（`data-model.md` の `EmployeeHourlyRate.employeeId`・`EmployeeHourlyRate.startMonth`〔`YYYY-MM-01` 境界〕・`EmployeeHourlyRate.hourlyRate`〔1以上正整数境界〕・`validateEmployeeExists`・`validateNotDuplicate`・論理従属 `EmployeeHourlyRate.effectiveEndDate` のうるう年/平年/年跨ぎ/30・31日月/最終行 `9999-12-31` 算出・`matchesCriteria` の5項目検索＆社員フィルタAND判定）を作成する (`tests/unit/domain/EmployeeHourlyRate.test.ts`)
- [X] T011 [P] [US1] `EmployeeHourlyRateQueryService` 結合テスト（初回0件・正本 Seed Data の `effectiveEndDate` 期待値完全一致および社員名結合・未登録社員フォールバック表記・単一取得 `findByKey`・5項目部分一致検索・大小/全半角区別・社員フィルタAND絞り込み・絞り込み時も `effectiveEndDate` が全履歴基準で正確に算出されること・副作用ゼロ確認）を作成する (`tests/integration/application/EmployeeHourlyRateQueryService.test.ts`)
- [X] T012 [P] [US1] `EmployeeHourlyRateService.register` 結合テスト（初回登録成功・中間開始年月挿入による直前行終了日再算出・複合PK重複拒否 `DUPLICATE_RATE_KEY`・不在社員拒否 `EMPLOYEE_NOT_FOUND`・不正ID/不正日付/0円・負数・小数単価拒否）を作成する (`tests/integration/application/EmployeeHourlyRateService.test.ts`)
- [X] T013 [P] [US1] `EmployeeHourlyRateForm` UI結合テスト（初期0件＆社員0件時の登録不可案内・Seed Data 一覧の社員名および `effectiveEndDate` 表示・`YYYY-MM` 年月入力からの自動 `YYYY-MM-01` 登録と終了日再算出・5項目検索および社員フィルタ・重複/未選択/不正単価エラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/EmployeeHourlyRateForm.test.tsx`)
- [X] T014 [P] [US1] 本番共通上部ナビゲーションコンポーネント（`AppShell`）に `S06: 社員時間単価管理` の切替・往復遷移テストを追加する (`tests/integration/ui/AppNavigation.test.tsx`)

### Implementation for User Story 1

- [X] T015 [P] [US1] `EmployeeHourlyRateQueryService`（`RepositoryRegistry` 経由で全履歴と社員一覧を取得し、フィルタ前に全履歴へ `EmployeeHourlyRate.resolveEffectivePeriods` を適用して `data-model.md` の論理従属 `EmployeeHourlyRate.effectiveEndDate` を算出したうえで `matchesCriteria` 絞り込み・単一取得・未登録社員フォールバックを提供、副作用ゼロ）を実装する (`src/application/queries/EmployeeHourlyRateQueryService.ts`)
- [X] T016 [US1] `EmployeeHourlyRateService` の `register` メソッド（`RepositoryRegistry` 経由、`data-model.md` の `EmployeeHourlyRate.employeeId`・`EmployeeHourlyRate.startMonth`・`EmployeeHourlyRate.hourlyRate` 制約・社員 FK 存在検証・複合 PK 重複検証を `EmployeeHourlyRate` ドメインへ委譲）を実装する (`src/application/services/EmployeeHourlyRateService.ts`)
- [X] T017 [US1] `EmployeeHourlyRateForm` UI コンポーネント（既存 `EmployeeListQueryService` 再利用による社員選択肢＆フィルタ・`<input type="month">` からの `YYYY-MM-01` 自動正規化・検索欄・`effectiveEndDate` 算出表示付き一覧テーブル・社員0件時登録不可案内・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/EmployeeHourlyRateForm.tsx`)
- [X] T018 [US1] 本番共通上部ナビゲーションバーコンポーネント `AppShell` へ `S06: 社員時間単価管理` を追加する（初回表示 `S01` 維持） (`src/infrastructure/ui/AppShell.tsx`)
- [X] T019 [US1] `DevPortalApp.tsx` へ `S06` 実画面・プレイグラウンド導線を追加し、`006-employee-hourly-rate` 専用プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・社員系正本 Seed Data 3テーブル投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/EmployeeHourlyRatePlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として一覧（終了日算出）・検索/フィルタ・新規登録・本番ナビゲーション・Dev Portal 動作が完了していること

---

## Phase 3: User Story 2 - 社員時間単価の金額更新 (Priority: P2)

**Goal**: 既存社員時間単価の複合主キー `(employeeId, startMonth)` を登録後不変のまま維持しつつ、正の整数制約を検証して `hourlyRate` のみを更新できる

**Independent Test**: `(EMP001, 2026-10-01)` の単価更新成功・複合PK不変確認、0円/負数/小数エラー拒否、未登録キーへの更新エラー、および編集画面での `社員`・`開始年月`・`終了年月日` 読み取り専用表示を単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T020 [P] [US2] `EmployeeHourlyRate.withHourlyRate` の不変インスタンス生成（`employeeId`・`startMonth` 不変保持）および `data-model.md` の `EmployeeHourlyRate.hourlyRate` バリデーション単体テストを追加する (`tests/unit/domain/EmployeeHourlyRate.test.ts`)
- [X] T021 [P] [US2] `EmployeeHourlyRateService.update` 結合テスト（単価更新・複合PK不変・不正単価エラー・未登録キーエラー `RATE_NOT_FOUND`）を追加する (`tests/integration/application/EmployeeHourlyRateService.test.ts`)
- [X] T022 [P] [US2] `EmployeeHourlyRateForm` 編集フロー UI結合テスト（編集モード切替・`社員`/`開始年月`/`終了年月日` 読取専用表示・単価更新成功・キャンセル・不正単価エラー時の状態維持）を追加する (`tests/integration/ui/EmployeeHourlyRateForm.test.tsx`)

### Implementation for User Story 2

- [X] T023 [US2] `EmployeeHourlyRate.withHourlyRate` および `EmployeeHourlyRateService.update`（`data-model.md` の `EmployeeHourlyRate.employeeId`・`EmployeeHourlyRate.startMonth` 不変、`EmployeeHourlyRate.hourlyRate` 検証をドメイン層へ委譲）を実装する (`src/domain/models/EmployeeHourlyRate.ts`, `src/application/services/EmployeeHourlyRateService.ts`)
- [X] T024 [US2] `EmployeeHourlyRateForm` へインライン編集UI（複合PK・終了年月日読取専用表示と補足案内・単価編集・保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/EmployeeHourlyRateForm.tsx`, `src/dev/EmployeeHourlyRatePlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 4: User Story 3 - 参照整合性チェック付きの社員時間単価削除と終了年月日の自動再算出 (Priority: P3)

**Goal**: 当該履歴の有効期間（`startMonth ≦ yearMonth ≦ effectiveEndDate`）内に `月別案件社員工数` が 0 件の単価履歴のみ確認ステップ付きで削除し、1 件以上存在する場合は削除を拒否し（Option B2）、削除後は残存履歴の `effectiveEndDate` が自動再算出される

**Independent Test**: 正本 Seed Data の `EMP001`（工数 `2026-08-01`〜`2026-11-01` あり）で `2026-04-01`・`2026-10-01` の削除が拒否されること、有効期間外（例：`2027-04-01`）は削除でき直前行 `2026-10-01` の終了日が `2027-03-31` から `9999-12-31` へ再算出されること、両端境界（`yearMonth === startMonth` / `yearMonth === effectiveEndDate`）の拒否を単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T025 [P] [US3] `EmployeeHourlyRate.validateDeletable` 単体テスト（期間内に `MonthlyEmployeeWorkHours.yearMonth` 存在で拒否、両端境界含む拒否、期間外のみ存在または0件で通過）を追加する (`tests/unit/domain/EmployeeHourlyRate.test.ts`)
- [X] T026 [P] [US3] `EmployeeHourlyRateService.delete` 結合テスト（正本 Seed Data での期間内工数あり拒否 `RATE_USED_BY_WORK_HOURS`、未使用期間 `2027-04-01` 削除成功＆残存行 `2026-10-01` の終了日 `9999-12-31` 再算出、削除後再登録成功、未登録キーエラー `RATE_NOT_FOUND`）を追加する (`tests/integration/application/EmployeeHourlyRateService.test.ts`)
- [X] T027 [P] [US3] `EmployeeHourlyRateForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・期間内工数ありの削除拒否エラー表示・未使用期間履歴の削除成功と残存行の終了日再算出表示）を追加する (`tests/integration/ui/EmployeeHourlyRateForm.test.tsx`)

### Implementation for User Story 3

- [X] T028 [US3] `EmployeeHourlyRate.validateDeletable` および `EmployeeHourlyRateService.delete`（`RepositoryRegistry` 経由で同一社員の全単価履歴および `data-model.md` の `MonthlyEmployeeWorkHours.yearMonth` を取得しドメイン層へ委譲）を実装する (`src/domain/models/EmployeeHourlyRate.ts`, `src/application/services/EmployeeHourlyRateService.ts`)
- [X] T029 [US3] `EmployeeHourlyRateForm` へ確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/EmployeeHourlyRateForm.tsx`, `src/dev/EmployeeHourlyRatePlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 5: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・`S01`〜`S05` 回帰含む全テストおよびカバレッジ90%以上・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T030 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T031 全自動テスト（`S01` + `S02` + `S03` + `S04` + `S05` + `S06`）およびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格および主要ビジネスロジックのカバレッジ90%以上を確認する (`tests/`)
- [X] T032 本番ビルド（`npm run build`）を実行し、`dist/index.html` の単一HTMLバンドル出力および `src/dev/`（`DevPortalApp` / 各プレイグラウンド）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T033 検証手順と実測結果を照合し、必要に応じて `specs/006-employee-hourly-rate/quickstart.md` を最新化する (`specs/006-employee-hourly-rate/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Foundational)**: 依存なし — 全ユーザーストーリー（Phase 2〜4）をブロック
- **Phase 2 (US1 / P1)**: Phase 1 完了に依存 — MVP 中核（一覧/終了日算出・検索/社員フィルタ・新規登録・本番ナビゲーション・Dev Portal）
- **Phase 3 (US2 / P2)**: Phase 2 完了後に実施（`EmployeeHourlyRateForm.tsx` / `EmployeeHourlyRateService.ts` を拡張）
- **Phase 4 (US3 / P3)**: Phase 3 完了後に実施（有効期間内工数チェック付き削除および削除確認UIを追加）
- **Phase 5 (Polish)**: Phase 2〜4 完了に依存

### Parallel Opportunities

- **Phase 1 内**: `T001`, `T002`, `T004`, `T008` は独立ファイルのため並列作成可能。`T005`（InMemory）と `T006`（LocalStorage）も並列実装可能。
- **Phase 2 (US1) 内**: テスト群 `T010`〜`T014` は別ファイルのため並列作成可能。`T015`（QueryService）と `T016`（Service）も並列実装可能。
- **Phase 3 / 4 内**: 各フェーズのテスト追加タスク（`T020`〜`T022`、`T025`〜`T027`）は別ファイルのため並列実行可能。

---

## Parallel Example: User Story 1

```text
# US1 テスト群を並列作成:
T010 [P] [US1] tests/unit/domain/EmployeeHourlyRate.test.ts
T011 [P] [US1] tests/integration/application/EmployeeHourlyRateQueryService.test.ts
T012 [P] [US1] tests/integration/application/EmployeeHourlyRateService.test.ts
T013 [P] [US1] tests/integration/ui/EmployeeHourlyRateForm.test.tsx
T014 [P] [US1] tests/integration/ui/AppNavigation.test.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2)

1. Phase 1（`EmployeeHourlyRate` ドメイン型・論理従属終了日算出・既存リポジトリ後方互換 CRUD 拡張・`RepositoryRegistry`・期待値フィクスチャ）を完了する。
2. Phase 2（User Story 1：一覧/終了日算出・検索/社員フィルタ・新規登録・`AppShell` `S06` 追加・Dev Portal）をテスト込みで完了する。
3. Phase 3（User Story 2：単価更新〔複合PK不変〕）→ Phase 4（User Story 3：有効期間内工数チェック付き削除〔Option B2〕＆終了日再算出）を順に積み上げる。
4. Phase 5（型チェック・`S01`〜`S05` 回帰含む全テスト＆カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
