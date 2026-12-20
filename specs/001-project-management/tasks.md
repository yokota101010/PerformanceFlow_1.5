---
description: "S01 (001-project-management: プロジェクト管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): プロジェクト管理 (S01)

**Input**: `/specs/001-project-management/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/project-management.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネントに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 一覧・検索・登録 / US2: 更新 / US3: 参照整合チェック付き削除）で独立して実装・テストできるようフェーズ分割している。

---

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: 並列実行可能（異なるファイルであり、未完了タスクへの依存がない）
- **[Story]**: ユーザーストーリーフェーズ内のタスクに必須（`[US1]`, `[US2]`, `[US3]`）。Setup / Foundational / Polish には付与しない
- すべてのタスクに具体的なファイルパスを記載する
- 制約付きフィールド実装タスクには `data-model.md` の `Entity.field` を明示引用する

## Path Conventions

- **Domain**: `src/domain/models/`, `src/domain/value-objects/`, `src/domain/repositories/`
- **Application**: `src/application/usecases/`, `src/application/services/`, `src/application/queries/`
- **Infrastructure**: `src/infrastructure/persistence/`, `src/infrastructure/ui/`
- **Dev Portal (隔離)**: `src/dev/`（`import.meta.env.DEV` ガード必須）
- **Tests**: `tests/fixtures/`, `tests/unit/`, `tests/integration/`

---

## Phase 1: Setup (プロジェクト基盤・共有設定)

**Purpose**: PerformanceFlow 共通の React + TypeScript + Vite（`vite-plugin-singlefile`）+ Vitest 基盤を構築する

- [X] T001 React 19 + TypeScript strict（`any` 禁止）+ Vite + `vite-plugin-singlefile`（`base: './'`）のプロジェクト設定を作成する (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`)
- [X] T002 [P] Vitest + `jsdom` + React Testing Library + `@vitest/coverage-v8` のテスト・カバレッジ設定を作成する (`vitest.config.ts`, `tests/setup.ts`)
- [X] T003 依存パッケージをインストール（`npm install`）し、エントリーポイントおよび共通デザイントークン CSS を作成する (`src/main.tsx`, `src/infrastructure/ui/styles/app.css`)

---

## Phase 2: Foundational (全ストーリー共通の前提基盤)

**Purpose**: 全ユーザーストーリーが依存するドメイン基本型・エラー定義・リポジトリ契約・永続化実装・`RepositoryRegistry`・正本 Seed Data フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T004 [P] `.specify/memory/domain-model.md` の Seed Data（`Project`: `PJ001` および `Matter`: `AK001`/`AK002`、独立属性）を忠実に再現した共通テストフィクスチャを作成する (`tests/fixtures/seedData.ts`)
- [X] T005 [P] 純粋なデータ契約インターフェース（`ProjectProps`, `MatterProps`）・ドメインエラーコード定数／エラークラス（`PROJECT_ERROR_CODES`, `ProjectDomainError`）・将来の値オブジェクト用空ベースを作成する (`src/domain/models/types.ts`, `src/domain/models/ProjectErrors.ts`, `src/domain/value-objects/types.ts`, `src/domain/value-objects/index.ts`)
- [X] T006 `Project` 具象エンティティクラス基本構造（`implements ProjectProps`・全プロパティ `readonly`、`data-model.md` の `Project.projectId` 形式検証および `Project.projectName` トリミング・文字数・UQ1重複検証・`matchesKeyword` 検索判定）とバレルファイルを作成する (`src/domain/models/Project.ts`, `src/domain/models/index.ts`)
- [X] T007 [P] ドメイン層リポジトリインターフェース（`ProjectRepository` および参照専用 `MatterRepository`）とバレルファイルを作成する (`src/domain/repositories/ProjectRepository.ts`, `src/domain/repositories/MatterRepository.ts`, `src/domain/repositories/index.ts`)
- [X] T008 [P] ストレージ定数・フォールバック状態型およびインメモリリポジトリ（`data-model.md` の `Project.projectId` 単調増加採番カウンタ・削除時カウンタ維持・`Matter.projectId` 存在確認対応）を作成する (`src/infrastructure/persistence/storageKeys.ts`, `src/infrastructure/persistence/StorageStatus.ts`, `src/infrastructure/persistence/InMemoryProjectRepository.ts`, `src/infrastructure/persistence/InMemoryMatterRepository.ts`)
- [X] T009 [P] LocalStorage リポジトリ（単一キー `{ version, lastSequence, items }` アトミック永続化・本番初回0件・`data-model.md` の `Project.projectId` 単調増加採番・`Matter.projectId` 参照・ストレージ例外および破損 JSON / 不正スキーマ検出時のインメモリフォールバックおよび警告状態保持）を作成する (`src/infrastructure/persistence/LocalStorageProjectRepository.ts`, `src/infrastructure/persistence/LocalStorageMatterRepository.ts`)
- [X] T010 `RepositoryRegistry`（テスト用 InMemory / 本番用 LocalStorage の唯一の切替・取得窓口、シードデータ投入およびリセット制御、他箇所でのリポジトリ直接 `new` 禁止を実現）を作成する (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T011 [P] アプリケーション層抽象インターフェース（`ProjectManagementUseCase`・Command DTOs・`ProjectListQuery`・`SearchProjectsCriteria`）とバレルファイルを作成する (`src/application/usecases/ProjectManagementUseCase.ts`, `src/application/usecases/ProjectListQuery.ts`, `src/application/usecases/index.ts`)
- [X] T012 `LocalStorageProjectRepository` の初回0件・自動保存/復元・単調増加採番永続化・シード投入時カウンタ同期・ストレージ例外および破損 JSON 読込時のフォールバックを検証する結合テストを作成する (`tests/integration/infrastructure/LocalStorageProjectRepository.test.ts`)

**Checkpoint**: 基盤準備完了 — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 3: User Story 1 - プロジェクトの一覧参照・部分一致検索と新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済みプロジェクトの `projectId` 昇順一覧表示、`projectId`/`projectName` 部分一致リアルタイム検索、および単調増加自動採番による新規登録と Dev Portal 検証環境を提供する

**Independent Test**: ストレージ空の初回起動で0件表示→新規登録で `PJ001` 採番、および正本 Seed Data（`PJ001`）投入状態で一覧表示→新規登録（`PJ002` 採番）→部分一致検索（`データ分析` / `PJ002` / 0件ヒット）→重複名・空文字・256文字エラー拒否を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T013 [P] [US1] `Project` ドメイン単体テスト（`data-model.md` の `Project.projectId` 形式境界 `PJ001`/`PJ999`/`PJ000`/`PJ1000`・`Project.projectName` 前後空白トリム・1/255/256文字境界・UQ1完全一致重複判定・`matchesKeyword` 部分一致判定）を作成する (`tests/unit/domain/Project.test.ts`)
- [X] T014 [P] [US1] `ProjectListQueryService` 結合テスト（初回0件・`projectId` 昇順一覧・単一取得・部分一致検索・検索0件・前後空白トリム・副作用ゼロ確認）を作成する (`tests/integration/application/ProjectListQueryService.test.ts`)
- [X] T015 [P] [US1] `ProjectManagementService.register` 結合テスト（正本 Seed Data 投入状態からの `PJ002` 自動採番・UQ1重複拒否・大小/全半角区別・空白トリム後重複拒否・採番上限 `PJ999` 超過エラー）を作成する (`tests/integration/application/ProjectManagementService.test.ts`)
- [X] T016 [P] [US1] `ProjectForm` UI結合テスト（初期空状態表示・Seed Data 一覧表示・検索欄リアルタイム絞り込み・新規登録フロー・バリデーション/重複エラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/ProjectForm.test.tsx`)

### Implementation for User Story 1

- [X] T017 [P] [US1] `ProjectListQueryService`（`RepositoryRegistry.getProjectRepository()` 経由で取得、昇順一覧・単一取得・`Project.matchesKeyword` による部分一致検索、副作用ゼロ）を実装する (`src/application/queries/ProjectListQueryService.ts`)
- [X] T018 [US1] `ProjectManagementService` の `register` メソッド（`RepositoryRegistry` 経由、`nextIdentity()` 単調増加採番、`data-model.md` の `Project.projectId`・`Project.projectName` 制約および UQ1 検証を `Project` ドメインへ委譲）を実装する (`src/application/services/ProjectManagementService.ts`)
- [X] T019 [US1] `ProjectForm` UI コンポーネント（検索欄・`projectId` 昇順一覧テーブル・新規登録フォーム・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/ProjectForm.tsx`)
- [X] T020 [US1] エントリーコンポーネント `src/App.tsx` を実装する（`import.meta.env.DEV` 分岐により開発時のみ Dev Portal を読み込み、本番ビルド時は `ProjectForm` のみを含め `src/dev/` をツリーシェイキング除去） (`src/App.tsx`)
- [X] T021 [US1] Dev Portal（`http://localhost:5173/` からのメニュー・実画面/プレイグラウンド切替）および `001-project-management` プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・正本 Seed Data 投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/ProjectManagementPlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として一覧・検索・新規登録・Dev Portal 動作が完了していること

---

## Phase 4: User Story 2 - プロジェクト名の更新 (Priority: P2)

**Goal**: 既存プロジェクトの `projectId` を不変のまま維持しつつ、一意制約（自身除外）および文字数制約を検証して `projectName` を更新できる

**Independent Test**: `PJ001`・`PJ002` 存在時に `PJ001` の名称更新成功・ID不変確認、`PJ002` と同名への更新拒否、自分自身の現行名称での更新許容、存在しない `PJ999` への更新エラーを単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T022 [P] [US2] `Project.withProjectName` の不変インスタンス生成・バリデーションおよび更新時 UQ1（`excludeProjectId` 指定による自身除外）の単体テストを追加する (`tests/unit/domain/Project.test.ts`)
- [X] T023 [P] [US2] `ProjectManagementService.update` 結合テスト（名称更新・ID不変・他プロジェクト重複拒否・自身同名許容・存在しないIDエラー `PROJECT_NOT_FOUND`）を追加する (`tests/integration/application/ProjectManagementService.test.ts`)
- [X] T024 [P] [US2] `ProjectForm` 編集フロー UI結合テスト（編集モード切替・ID読取専用・名称更新成功・キャンセル・重複エラー時の状態不変）を追加する (`tests/integration/ui/ProjectForm.test.tsx`)

### Implementation for User Story 2

- [X] T025 [US2] `Project.withProjectName` および `ProjectManagementService.update`（`data-model.md` の `Project.projectId` 不変・`Project.projectName` トリミング/長さ/自身除外 UQ1 検証をドメイン層へ委譲）を実装する (`src/domain/models/Project.ts`, `src/application/services/ProjectManagementService.ts`)
- [X] T026 [US2] `ProjectForm` へインラインまたはフォーム編集UI（`projectId` 読取専用・更新保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/ProjectForm.tsx`, `src/dev/ProjectManagementPlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 5: User Story 3 - 参照整合性チェック付きのプロジェクト削除 (Priority: P3)

**Goal**: 配下に `案件`（`Matter`）が存在しないプロジェクトのみ確認ステップ付きで安全に削除し、案件が紐づくプロジェクトの削除を拒否するとともに、削除後も単調増加採番を維持する

**Independent Test**: 正本 Seed Data の `PJ001`（配下 `AK001`/`AK002` あり）の削除がエラーで拒否され、案件0件の `PJ002` は削除成功し、その後の新規登録が `PJ003` となることを単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T027 [P] [US3] `Project.validateDeletable` 単体テスト（`hasRelatedMatters === true` で `PROJECT_HAS_RELATED_MATTERS` 送出、`false` で通過）を追加する (`tests/unit/domain/Project.test.ts`)
- [X] T028 [P] [US3] `ProjectManagementService.delete` 結合テスト（正本 Seed Data の `PJ001` 削除拒否、新規 `PJ002` 削除成功、削除後の新規登録が `PJ003` 単調増加、存在しない `PJ999` 削除エラー `PROJECT_NOT_FOUND`）を追加する (`tests/integration/application/ProjectManagementService.test.ts`)
- [X] T029 [P] [US3] `ProjectForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・未使用プロジェクト削除成功・案件紐づきプロジェクト削除拒否メッセージ表示）を追加する (`tests/integration/ui/ProjectForm.test.tsx`)

### Implementation for User Story 3

- [X] T030 [US3] `Project.validateDeletable` および `ProjectManagementService.delete`（`RepositoryRegistry.getMatterRepository()` 経由で `data-model.md` の `Matter.projectId` 参照整合を確認しドメイン層へ委譲、採番カウンタ維持）を実装する (`src/domain/models/Project.ts`, `src/application/services/ProjectManagementService.ts`)
- [X] T031 [US3] `ProjectForm` へ誤操作防止の削除確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/ProjectForm.tsx`, `src/dev/ProjectManagementPlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 6: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・カバレッジ90%目安・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T032 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T033 全自動テストおよびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格およびドメイン層・アプリケーション層の主要ビジネスロジックでカバレッジ90%以上を確認する (`tests/`)
- [X] T034 本番ビルド（`npm run build`）を実行し、`dist/index.html` が `vite-plugin-singlefile` による単一ファイルで出力され、かつ `src/dev/`（Dev Portal / プレイグラウンド / シード投入デバッグUI）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T035 検証手順と実測結果を照合し、必要に応じて `specs/001-project-management/quickstart.md` を最新化する (`specs/001-project-management/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: 依存なし — 即開始可能
- **Phase 2 (Foundational)**: Phase 1 完了に依存 — 全ユーザーストーリー（Phase 3〜5）をブロック
- **Phase 3 (US1 / P1)**: Phase 2 完了に依存 — MVP 中核（一覧・検索・新規登録・Dev Portal）
- **Phase 4 (US2 / P2)**: Phase 3 完了後に実施（`ProjectForm.tsx` / `ProjectManagementService.ts` を拡張）
- **Phase 5 (US3 / P3)**: Phase 3 完了後に実施可能（Phase 4 完了後に順次適用することで UI・Service の競合を回避）
- **Phase 6 (Polish)**: Phase 3〜5 完了に依存

### Parallel Opportunities

- **Phase 2 内**: `T004`, `T005`, `T007`, `T011` は独立ファイルのため並列作成可能。`T008`（InMemory）と `T009`（LocalStorage）も並列実装可能。
- **Phase 3 (US1) 内**: テスト群 `T013`, `T014`, `T015`, `T016` は別ファイルのため並列作成可能。`T017`（QueryService）と `T018`（Service）も並列実装可能。
- **Phase 4 (US2) / Phase 5 (US3) 内**: 各フェーズのテスト追加タスク（`T022`/`T023`/`T024`、`T027`/`T028`/`T029`）は別ファイルのため並列実行可能。

---

## Parallel Example: User Story 1

```text
# US1 テスト群を並列で整備:
T013 [P] [US1] tests/unit/domain/Project.test.ts
T014 [P] [US1] tests/integration/application/ProjectListQueryService.test.ts
T015 [P] [US1] tests/integration/application/ProjectManagementService.test.ts
T016 [P] [US1] tests/integration/ui/ProjectForm.test.tsx

# Query と Command Service を並列で実装:
T017 [P] [US1] src/application/queries/ProjectListQueryService.ts
T018     [US1] src/application/services/ProjectManagementService.ts
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2 → Phase 3)

1. Phase 1（プロジェクト基盤）と Phase 2（ドメイン基本型・リポジトリ・`RepositoryRegistry`・Seed Data）を完了する。
2. Phase 3（User Story 1：一覧・部分一致検索・新規登録・Dev Portal）をテスト込みで完了し、MVP 動作を検証する。
3. Phase 4（User Story 2：名称更新）→ Phase 5（User Story 3：参照整合チェック付き削除）を順に積み上げる。
4. Phase 6（型チェック・カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
