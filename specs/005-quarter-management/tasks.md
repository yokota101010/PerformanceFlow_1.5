---
description: "S05 (005-quarter-management: 四半期区分マスタ管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): 四半期区分マスタ管理 (S05)

**Input**: `/specs/005-quarter-management/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/quarter-management.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネント・本番ナビゲーションに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 初回自動投入・一覧・部分一致検索・新規登録・ナビゲーション / US2: 期区分・期間更新〔PK不変・整合性制約〕 / US3: 確認ステップ付き削除・再登録）で独立して実装・テストできるようフェーズ分割している。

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

**Purpose**: `S01`〜`S04` 構築済み基盤上で、全ユーザーストーリーが依存する `Quarter` ドメイン型・エラー定義・標準 4 件定数・リポジトリ契約/実装（初回自動初期投入対応）・`RepositoryRegistry` 拡張・正本 Seed Data フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T001 [P] `.specify/memory/domain-model.md` の Seed Data（`Quarter`: `1Q`〜`4Q` — 独立属性のみ）を共通テストフィクスチャへ追加する (`tests/fixtures/seedData.ts`)
- [X] T002 [P] 純粋なデータ契約型（`QuarterCode`, `HalfYearType`, `QuarterProps`）およびドメインエラーコード定数／エラークラス（`QUARTER_ERROR_CODES`, `QuarterDomainError`）を作成する (`src/domain/models/types.ts`, `src/domain/models/QuarterErrors.ts`)
- [X] T003 `Quarter` 具象エンティティクラス基本構造（`implements QuarterProps`・全プロパティ `readonly`・`DEFAULT_QUARTERS` 標準4件定数、`data-model.md` の `Quarter.quarterCode`・`Quarter.halfYearType`〔定義域および `1Q`/`2Q`＝上期・`3Q`/`4Q`＝下期整合性制約〕・`Quarter.periodLabel` 制約検証、`validateNotDuplicate`・`compare`・`matchesKeyword`）を作成しバレルファイルへ追加する (`src/domain/models/Quarter.ts`, `src/domain/models/index.ts`)
- [X] T004 [P] ドメイン層リポジトリインターフェース（自然キー `QuarterRepository`：`findAll` / `findById` / `save` / `delete`）を作成しバレルファイルへ追加する (`src/domain/repositories/QuarterRepository.ts`, `src/domain/repositories/index.ts`)
- [X] T005 [P] ストレージ定数キー（`QUARTERS`）を追加し、インメモリリポジトリ `InMemoryQuarterRepository`（0件開始・`1Q`〜`4Q` 昇順返却・`seed` / `clear`）を作成する (`src/infrastructure/persistence/storageKeys.ts`, `src/infrastructure/persistence/InMemoryQuarterRepository.ts`)
- [X] T006 [P] `LocalStorageQuarterRepository`（単一キー `{ version, items }` アトミック永続化・キー未存在の本番初回起動時のみ `DEFAULT_QUARTERS` 4件を自動初期投入＆永続化・明示的全件削除後の空配列保持・アクセス例外および破損 JSON / 不正スキーマ検出時の安全フォールバック＆警告状態保持）を作成する (`src/infrastructure/persistence/LocalStorageQuarterRepository.ts`)
- [X] T007 `RepositoryRegistry` へ `QuarterRepository` の取得・切替・Seed 投入（`seedQuarters`）・クリア・状態観測メソッド（`getQuarterStorageStatus` / `inspectLocalStorage` 拡張）を統合する（他箇所でのリポジトリ直接 `new` 禁止を維持） (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T008 [P] アプリケーション層抽象インターフェース（`QuarterManagementUseCase`・Command DTOs・`QuarterListQuery`・`SearchQuartersCriteria`）を作成しバレルファイルへ追加する (`src/application/usecases/QuarterManagementUseCase.ts`, `src/application/usecases/QuarterListQuery.ts`, `src/application/usecases/index.ts`)
- [X] T009 `LocalStorageQuarterRepository` の初回自動初期投入（4件保存＆復元）・明示的全件削除後の0件保持・自動保存/復元・破損 JSON / 不正スキーマ / アクセス例外フォールバック・`clearAll` / `inspectLocalStorage` を検証する結合テストを作成する (`tests/integration/infrastructure/LocalStorageQuarterRepository.test.ts`)

**Checkpoint**: 基盤準備完了（S01〜S04 既存テスト回帰なし） — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 2: User Story 1 - 四半期区分の一覧参照・部分一致検索と新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済み四半期区分の `1Q`〜`4Q` 昇順一覧表示、3項目（`quarterCode`/`halfYearType`/`periodLabel`）部分一致リアルタイム検索、定義域・整合性制約（Option A）・主キー重複検証を伴う新規登録、本番上部ナビゲーション（`S05` 追加）、および Dev Portal 検証環境を提供する

**Independent Test**: 標準4件（`1Q`〜`4Q`）存在状態で昇順一覧・部分一致検索（大小/全半角区別）ができること、空状態から新規登録できること、PK重複・定義域外コード・不正期区分・整合性違反（`1Q`＋`下期` 等）・空文字/256文字以上期間が拒否されること、および `AppShell` の `S01`〜`S05` 切替を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T010 [P] [US1] `Quarter` ドメイン単体テスト（`data-model.md` の `Quarter.quarterCode` 定義域・`Quarter.halfYearType` 定義域および `1Q`/`2Q`＝上期・`3Q`/`4Q`＝下期整合性制約・`Quarter.periodLabel` 前後空白トリム/1・255・256文字境界・`validateNotDuplicate`・`compare`・`matchesKeyword` 部分一致判定）を作成する (`tests/unit/domain/Quarter.test.ts`)
- [X] T011 [P] [US1] `QuarterListQueryService` 結合テスト（0件・正本4件の `1Q`〜`4Q` 昇順一覧・単一取得・3項目部分一致検索・大小/全半角区別・検索0件・前後空白トリム・副作用ゼロ確認）を作成する (`tests/integration/application/QuarterListQueryService.test.ts`)
- [X] T012 [P] [US1] `QuarterManagementService.register` 結合テスト（新規登録成功・PK重複拒否 `DUPLICATE_QUARTER_CODE`・定義域外コード/期区分拒否・`1Q`＋`下期` / `3Q`＋`上期` 整合性違反拒否 `HALF_YEAR_MISMATCH`・空文字/空白/256文字期間拒否）を作成する (`tests/integration/application/QuarterManagementService.test.ts`)
- [X] T013 [P] [US1] `QuarterForm` UI結合テスト（空状態表示＆新規登録・正本4件一覧表示＆全4件登録済み案内・3項目リアルタイム検索・PK重複および整合性エラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/QuarterForm.test.tsx`)
- [X] T014 [P] [US1] 本番共通上部ナビゲーションコンポーネント（`AppShell`）に `S05: 四半期区分マスタ管理` の切替・往復遷移テストを追加する (`tests/integration/ui/AppNavigation.test.tsx`)

### Implementation for User Story 1

- [X] T015 [P] [US1] `QuarterListQueryService`（`RepositoryRegistry.getQuarterRepository()` 経由で取得、昇順一覧・単一取得・`Quarter.matchesKeyword` による部分一致検索、副作用ゼロ）を実装する (`src/application/queries/QuarterListQueryService.ts`)
- [X] T016 [US1] `QuarterManagementService` の `register` メソッド（`RepositoryRegistry` 経由、`data-model.md` の `Quarter.quarterCode`・`Quarter.halfYearType`・`Quarter.periodLabel` 制約および PK 重複検証を `Quarter` ドメインへ委譲）を実装する (`src/application/services/QuarterManagementService.ts`)
- [X] T017 [US1] `QuarterForm` UI コンポーネント（検索欄・`1Q`〜`4Q` 昇順一覧テーブル・新規登録フォーム〔四半期区分選択に伴う期区分初期連動・全4件登録済み案内含む〕・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/QuarterForm.tsx`)
- [X] T018 [US1] 本番共通上部ナビゲーションバーコンポーネント `AppShell` へ `S05: 四半期区分マスタ管理` を追加する（初回表示 `S01` 維持） (`src/infrastructure/ui/AppShell.tsx`)
- [X] T019 [US1] `DevPortalApp.tsx` へ `S05` 実画面・プレイグラウンド導線を追加し、`005-quarter-management` 専用プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・標準4件 Seed Data 投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/QuarterManagementPlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として初回自動投入・一覧・検索・新規登録・本番ナビゲーション・Dev Portal 動作が完了していること

---

## Phase 3: User Story 2 - 四半期区分（期区分・期間）の更新 (Priority: P2)

**Goal**: 既存四半期区分の `quarterCode`（PK）を不変のまま維持しつつ、整合性制約（`1Q`/`2Q`＝上期、`3Q`/`4Q`＝下期）および文字数・空白トリミング制約を検証して `halfYearType`・`periodLabel` を更新できる

**Independent Test**: `1Q` の期間更新成功・PK不変確認、`1Q` に `下期` を指定する整合性エラー拒否、空文字/256文字エラー拒否、未登録コードへの更新エラーを単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T020 [P] [US2] `Quarter.withDetails` の不変インスタンス生成（`quarterCode` 不変保持）および `data-model.md` の `Quarter.halfYearType`（整合性制約）・`Quarter.periodLabel` バリデーション単体テストを追加する (`tests/unit/domain/Quarter.test.ts`)
- [X] T021 [P] [US2] `QuarterManagementService.update` 結合テスト（期間更新・PK不変・整合性違反 `HALF_YEAR_MISMATCH` 拒否・不正期間エラー・未登録コードエラー `QUARTER_NOT_FOUND`）を追加する (`tests/integration/application/QuarterManagementService.test.ts`)
- [X] T022 [P] [US2] `QuarterForm` 編集フロー UI結合テスト（編集モード切替・`四半期区分` 読取専用表示・期間更新成功・キャンセル・整合性エラーおよび空文字エラー時の状態維持）を追加する (`tests/integration/ui/QuarterForm.test.tsx`)

### Implementation for User Story 2

- [X] T023 [US2] `Quarter.withDetails` および `QuarterManagementService.update`（`data-model.md` の `Quarter.quarterCode` 不変・`Quarter.halfYearType` および `Quarter.periodLabel` 検証をドメイン層へ委譲）を実装する (`src/domain/models/Quarter.ts`, `src/application/services/QuarterManagementService.ts`)
- [X] T024 [US2] `QuarterForm` へインライン編集UI（`四半期区分` 読取専用・`期区分` セレクト・`期間` 入力・保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/QuarterForm.tsx`, `src/dev/QuarterManagementPlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 4: User Story 3 - 確認ステップ付きの四半期区分削除 (Priority: P3)

**Goal**: 登録済みの四半期区分を確認ステップを経て削除でき、削除した区分コードを再登録できる（未登録コードは対象不在エラー）

**Independent Test**: `4Q` を確認ステップを経て削除でき、削除後に `4Q` を再登録できること、削除キャンセル時は状態不変であること、未登録コード削除がエラーになることを単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T025 [P] [US3] `QuarterManagementService.delete` 結合テスト（`4Q` 削除成功→再登録成功、未登録コード削除エラー `QUARTER_NOT_FOUND`）を追加する (`tests/integration/application/QuarterManagementService.test.ts`)
- [X] T026 [P] [US3] `QuarterForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・`4Q` 削除成功および削除後の再登録成功）を追加する (`tests/integration/ui/QuarterForm.test.tsx`)

### Implementation for User Story 3

- [X] T027 [US3] `QuarterManagementService.delete`（存在検証後に `QuarterRepository.delete` 実行）を実装する (`src/application/services/QuarterManagementService.ts`)
- [X] T028 [US3] `QuarterForm` へ確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/QuarterForm.tsx`, `src/dev/QuarterManagementPlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 5: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・`S01`〜`S04` 回帰含む全テストおよびカバレッジ90%以上・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T029 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T030 全自動テスト（`S01` + `S02` + `S03` + `S04` + `S05`）およびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格および主要ビジネスロジックのカバレッジ90%以上を確認する (`tests/`)
- [X] T031 本番ビルド（`npm run build`）を実行し、`dist/index.html` の単一HTMLバンドル出力および `src/dev/`（`DevPortalApp` / 各プレイグラウンド）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T032 検証手順と実測結果を照合し、必要に応じて `specs/005-quarter-management/quickstart.md` を最新化する (`specs/005-quarter-management/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Foundational)**: 依存なし — 全ユーザーストーリー（Phase 2〜4）をブロック
- **Phase 2 (US1 / P1)**: Phase 1 完了に依存 — MVP 中核（初回自動投入・一覧・検索・新規登録・本番ナビゲーション・Dev Portal）
- **Phase 3 (US2 / P2)**: Phase 2 完了後に実施（`QuarterForm.tsx` / `QuarterManagementService.ts` を拡張）
- **Phase 4 (US3 / P3)**: Phase 3 完了後に実施（削除および削除確認UIを追加）
- **Phase 5 (Polish)**: Phase 2〜4 完了に依存

### Parallel Opportunities

- **Phase 1 内**: `T001`, `T002`, `T004`, `T008` は独立ファイルのため並列作成可能。`T005`（InMemory）と `T006`（LocalStorage）も並列実装可能。
- **Phase 2 (US1) 内**: テスト群 `T010`〜`T014` は別ファイルのため並列作成可能。`T015`（QueryService）と `T016`（Service）も並列実装可能。
- **Phase 3 / 4 内**: 各フェーズのテスト追加タスク（`T020`〜`T022`、`T025`〜`T026`）は別ファイルのため並列実行可能。

---

## Parallel Example: User Story 1

```text
# US1 テスト群を並列作成:
T010 [P] [US1] tests/unit/domain/Quarter.test.ts
T011 [P] [US1] tests/integration/application/QuarterListQueryService.test.ts
T012 [P] [US1] tests/integration/application/QuarterManagementService.test.ts
T013 [P] [US1] tests/integration/ui/QuarterForm.test.tsx
T014 [P] [US1] tests/integration/ui/AppNavigation.test.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2)

1. Phase 1（`Quarter` ドメイン型・標準 4 件定数・InMemory/LocalStorage リポジトリ・`RepositoryRegistry`・Seed Data）を完了する。
2. Phase 2（User Story 1：初回自動投入・一覧・検索・新規登録・`AppShell` `S05` 追加・Dev Portal）をテスト込みで完了する。
3. Phase 3（User Story 2：期区分・期間更新〔PK不変・整合性制約〕）→ Phase 4（User Story 3：確認ステップ付き削除・再登録）を順に積み上げる。
4. Phase 5（型チェック・`S01`〜`S04` 回帰含む全テスト＆カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
