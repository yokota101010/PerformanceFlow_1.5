---
description: "S03 (003-partner-management: 発注先管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): 発注先管理 (S03)

**Input**: `/specs/003-partner-management/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/partner-management.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネント・本番ナビゲーションに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 一覧・検索・登録・ナビゲーション / US2: 更新 / US3: 2参照先チェック付き削除）で独立して実装・テストできるようフェーズ分割している。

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

**Purpose**: `S01`・`S02` 構築済み基盤上で、全ユーザーストーリーが依存する `Partner` ドメイン型・エラー定義・3リポジトリ契約/実装・`RepositoryRegistry` 拡張・正本 Seed Data フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T001 [P] `.specify/memory/domain-model.md` の Seed Data（`Partner`: `BP001`/`BP002`、`Member`: 5名、`Order`: 8件 — いずれも独立属性のみ）を共通テストフィクスチャへ追加する (`tests/fixtures/seedData.ts`)
- [X] T002 [P] 純粋なデータ契約インターフェース（`PartnerProps`, `MemberProps`, `OrderProps`）およびドメインエラーコード定数／エラークラス（`PARTNER_ERROR_CODES`, `PartnerDomainError`）を作成する (`src/domain/models/types.ts`, `src/domain/models/PartnerErrors.ts`)
- [X] T003 `Partner` 具象エンティティクラス基本構造（`implements PartnerProps`・全プロパティ `readonly`、`data-model.md` の `Partner.partnerId` 形式検証・`Partner.partnerName` トリミング/長さ/UQ1重複検証・`formatPartnerId`/`parseSequence`/`matchesKeyword`）を作成しバレルファイルへ追加する (`src/domain/models/Partner.ts`, `src/domain/models/index.ts`)
- [X] T004 [P] ドメイン層リポジトリインターフェース（`PartnerRepository`、および参照専用の `MemberRepository`・`OrderRepository`）を作成しバレルファイルへ追加する (`src/domain/repositories/PartnerRepository.ts`, `src/domain/repositories/MemberRepository.ts`, `src/domain/repositories/OrderRepository.ts`, `src/domain/repositories/index.ts`)
- [X] T005 [P] ストレージ定数キーを追加し、インメモリ 3 リポジトリ（`data-model.md` の `Partner.partnerId` 単調増加採番カウンタ・削除時カウンタ維持・`Member.partnerId` および `Order.partnerId` 存在確認対応）を作成する (`src/infrastructure/persistence/storageKeys.ts`, `src/infrastructure/persistence/InMemoryPartnerRepository.ts`, `src/infrastructure/persistence/InMemoryMemberRepository.ts`, `src/infrastructure/persistence/InMemoryOrderRepository.ts`)
- [X] T006 [P] LocalStorage 3 リポジトリ（単一キー `{ version, lastSequence, items }` アトミック永続化・本番初回0件・`data-model.md` の `Partner.partnerId` 単調増加採番・`Member.partnerId` および `Order.partnerId` 参照・アクセス例外および破損 JSON / 不正スキーマ検出時の安全フォールバック＆警告状態保持）を作成する (`src/infrastructure/persistence/LocalStoragePartnerRepository.ts`, `src/infrastructure/persistence/LocalStorageMemberRepository.ts`, `src/infrastructure/persistence/LocalStorageOrderRepository.ts`)
- [X] T007 `RepositoryRegistry` へ `Partner`・`Member`・`Order` の取得・切替・Seed 投入（`seedPartners`）・クリア・状態観測メソッド（`getPartnerStorageStatus` / `getPartnerLastSequence` / `inspectLocalStorage` 拡張）を統合する（他箇所でのリポジトリ直接 `new` 禁止を維持） (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T008 [P] アプリケーション層抽象インターフェース（`PartnerManagementUseCase`・Command DTOs・`PartnerListQuery`・`SearchPartnersCriteria`）を作成しバレルファイルへ追加する (`src/application/usecases/PartnerManagementUseCase.ts`, `src/application/usecases/PartnerListQuery.ts`, `src/application/usecases/index.ts`)
- [X] T009 `LocalStoragePartnerRepository` の初回0件・自動保存/復元・単調増加採番永続化・シード投入時カウンタ同期・採番上限・破損 JSON / アクセス例外フォールバック・2参照リポジトリ復元を検証する結合テストを作成する (`tests/integration/infrastructure/LocalStoragePartnerRepository.test.ts`)

**Checkpoint**: 基盤準備完了 — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 2: User Story 1 - 発注先の一覧参照・部分一致検索と新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済み発注先の `partnerId` 昇順一覧表示、`partnerId`/`partnerName` 部分一致リアルタイム検索、UQ1 重複検証かつ単調増加自動採番による新規登録、本番上部ナビゲーション（`S03` 追加）、および Dev Portal 検証環境を提供する

**Independent Test**: 初回0件表示→新規登録で `BP001` 採番、Seed Data（`BP001: Ａソフトウェア` / `BP002: Ｂエンジニアリング`）投入状態で昇順一覧・部分一致検索・新規登録（`BP003`）・UQ1重複拒否（全角/半角区別含む）・バリデーションエラー拒否、および `AppShell` の `S01` ⇔ `S02` ⇔ `S03` 切替を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T010 [P] [US1] `Partner` ドメイン単体テスト（`data-model.md` の `Partner.partnerId` 形式境界 `BP001`/`BP999`/`BP000`/`BP1000`・`Partner.partnerName` 前後空白トリム・1/255/256文字境界・UQ1完全一致重複判定および全角/半角区別・`formatPartnerId`/`parseSequence`・`matchesKeyword` 部分一致判定）を作成する (`tests/unit/domain/Partner.test.ts`)
- [X] T011 [P] [US1] `PartnerListQueryService` 結合テスト（初回0件・`partnerId` 昇順一覧・単一取得・部分一致検索・大小/全半角区別・検索0件・前後空白トリム・副作用ゼロ確認）を作成する (`tests/integration/application/PartnerListQueryService.test.ts`)
- [X] T012 [P] [US1] `PartnerManagementService.register` 結合テスト（初回 `BP001`・正本 Seed Data からの `BP003` 自動採番・UQ1重複拒否・全半角違い許容・空文字/空白/256文字拒否・採番上限 `BP999` 超過エラー）を作成する (`tests/integration/application/PartnerManagementService.test.ts`)
- [X] T013 [P] [US1] `PartnerForm` UI結合テスト（初期空状態表示・Seed Data 一覧表示・検索欄リアルタイム絞り込み・新規登録・重複エラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/PartnerForm.test.tsx`)
- [X] T014 [P] [US1] 本番共通上部ナビゲーションコンポーネント（`AppShell`）に `S03: 発注先管理` の切替・往復遷移テストを追加する (`tests/integration/ui/AppNavigation.test.tsx`)

### Implementation for User Story 1

- [X] T015 [P] [US1] `PartnerListQueryService`（`RepositoryRegistry.getPartnerRepository()` 経由で取得、昇順一覧・単一取得・`Partner.matchesKeyword` による部分一致検索、副作用ゼロ）を実装する (`src/application/queries/PartnerListQueryService.ts`)
- [X] T016 [US1] `PartnerManagementService` の `register` メソッド（`RepositoryRegistry` 経由、`nextIdentity()` 単調増加採番、`data-model.md` の `Partner.partnerId`・`Partner.partnerName` 制約および UQ1 検証を `Partner` ドメインへ委譲）を実装する (`src/application/services/PartnerManagementService.ts`)
- [X] T017 [US1] `PartnerForm` UI コンポーネント（検索欄・`partnerId` 昇順一覧テーブル・新規登録フォーム・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/PartnerForm.tsx`)
- [X] T018 [US1] 本番共通上部ナビゲーションバーコンポーネント `AppShell` へ `S03: 発注先管理` を追加する（初回表示 `S01` 維持） (`src/infrastructure/ui/AppShell.tsx`)
- [X] T019 [US1] `DevPortalApp.tsx` へ `S03` 実画面・プレイグラウンド導線を追加し、`003-partner-management` 専用プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・発注先系正本 Seed Data 3テーブル投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/PartnerManagementPlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として一覧・検索・新規登録・本番ナビゲーション・Dev Portal 動作が完了していること

---

## Phase 3: User Story 2 - 発注先名の更新 (Priority: P2)

**Goal**: 既存発注先の `partnerId` を不変のまま維持しつつ、一意制約（自身除外）および文字数・空白トリミング制約を検証して `partnerName` を更新できる

**Independent Test**: `BP001` の名称更新成功・ID不変確認、`BP002` と同名への更新拒否、自分自身の現行名称での更新許容、空文字/256文字エラー拒否、存在しない `BP999` への更新エラーを単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T020 [P] [US2] `Partner.withPartnerName` の不変インスタンス生成・バリデーションおよび更新時 UQ1（`excludePartnerId` 指定による自身除外）の単体テストを追加する (`tests/unit/domain/Partner.test.ts`)
- [X] T021 [P] [US2] `PartnerManagementService.update` 結合テスト（名称更新・ID不変・他発注先重複拒否・自身同名許容・不正名称エラー・存在しないIDエラー `PARTNER_NOT_FOUND`）を追加する (`tests/integration/application/PartnerManagementService.test.ts`)
- [X] T022 [P] [US2] `PartnerForm` 編集フロー UI結合テスト（編集モード切替・ID読取専用・名称更新成功・キャンセル・重複エラー時の状態維持）を追加する (`tests/integration/ui/PartnerForm.test.tsx`)

### Implementation for User Story 2

- [X] T023 [US2] `Partner.withPartnerName` および `PartnerManagementService.update`（`data-model.md` の `Partner.partnerId` 不変・`Partner.partnerName` トリミング/長さ/自身除外 UQ1 検証をドメイン層へ委譲）を実装する (`src/domain/models/Partner.ts`, `src/application/services/PartnerManagementService.ts`)
- [X] T024 [US2] `PartnerForm` へインライン編集UI（`partnerId` 読取専用・保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/PartnerForm.tsx`, `src/dev/PartnerManagementPlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 4: User Story 3 - 参照整合性チェック付きの発注先削除 (Priority: P3)

**Goal**: `要員` および `発注` の両方が0件の発注先のみ確認ステップ付きで安全に削除し、片方または両方に参照が存在する場合は該当する参照先をすべて明示して削除を拒否し、削除後も単調増加採番を維持する

**Independent Test**: 正本 Seed Data の `BP001`（両方あり→双方明示拒否）、要員のみあり（要員のみ明示拒否）、発注のみあり（発注のみ明示拒否）、両方0件の `BP003`（削除成功→次登録 `BP004` 単調増加）を単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T025 [P] [US3] `Partner.validateDeletable` 単体テスト（両方 `true` で双方明示・要員のみ `true` で要員のみ明示・発注のみ `true` で発注のみ明示・両方 `false` で通過）を追加する (`tests/unit/domain/Partner.test.ts`)
- [X] T026 [P] [US3] `PartnerManagementService.delete` 結合テスト（正本 Seed Data `BP001` の双方明示拒否、要員のみ/発注のみ各拒否、未使用 `BP003` 削除成功→次登録 `BP004` 単調増加、存在しない `BP999` 削除エラー `PARTNER_NOT_FOUND`）を追加する (`tests/integration/application/PartnerManagementService.test.ts`)
- [X] T027 [P] [US3] `PartnerForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・両方参照あり `BP001` の双方明示エラー表示・未使用発注先削除成功）を追加する (`tests/integration/ui/PartnerForm.test.tsx`)

### Implementation for User Story 3

- [X] T028 [US3] `Partner.validateDeletable` および `PartnerManagementService.delete`（`RepositoryRegistry` 経由で `data-model.md` の `Member.partnerId` および `Order.partnerId` 存在確認を並列取得しドメイン層へ委譲、採番カウンタ維持）を実装する (`src/domain/models/Partner.ts`, `src/application/services/PartnerManagementService.ts`)
- [X] T029 [US3] `PartnerForm` へ確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/PartnerForm.tsx`, `src/dev/PartnerManagementPlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 5: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・`S01`/`S02` 回帰含む全テストおよびカバレッジ90%以上・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T030 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T031 全自動テスト（`S01` + `S02` + `S03`）およびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格および主要ビジネスロジックのカバレッジ90%以上を確認する (`tests/`)
- [X] T032 本番ビルド（`npm run build`）を実行し、`dist/index.html` の単一HTMLバンドル出力および `src/dev/`（`DevPortalApp` / 各プレイグラウンド）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T033 検証手順と実測結果を照合し、必要に応じて `specs/003-partner-management/quickstart.md` を最新化する (`specs/003-partner-management/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Foundational)**: 依存なし — 全ユーザーストーリー（Phase 2〜4）をブロック
- **Phase 2 (US1 / P1)**: Phase 1 完了に依存 — MVP 中核（一覧・検索・新規登録・本番ナビゲーション・Dev Portal）
- **Phase 3 (US2 / P2)**: Phase 2 完了後に実施（`PartnerForm.tsx` / `PartnerManagementService.ts` を拡張）
- **Phase 4 (US3 / P3)**: Phase 3 完了後に実施（2参照先削除検証および削除確認UIを追加）
- **Phase 5 (Polish)**: Phase 2〜4 完了に依存

### Parallel Opportunities

- **Phase 1 内**: `T001`, `T002`, `T004`, `T008` は独立ファイルのため並列作成可能。`T005`（InMemory 3種）と `T006`（LocalStorage 3種）も並列実装可能。
- **Phase 2 (US1) 内**: テスト群 `T010`〜`T014` は別ファイルのため並列作成可能。`T015`（QueryService）と `T016`（Service）も並列実装可能。
- **Phase 3 / 4 内**: 各フェーズのテスト追加タスク（`T020`〜`T022`、`T025`〜`T027`）は別ファイルのため並列実行可能。

---

## Parallel Example: User Story 1

```text
# US1 テスト群を並列作成:
T010 [P] [US1] tests/unit/domain/Partner.test.ts
T011 [P] [US1] tests/integration/application/PartnerListQueryService.test.ts
T012 [P] [US1] tests/integration/application/PartnerManagementService.test.ts
T013 [P] [US1] tests/integration/ui/PartnerForm.test.tsx
T014 [P] [US1] tests/integration/ui/AppNavigation.test.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2)

1. Phase 1（`Partner` ドメイン型・3リポジトリ・`RepositoryRegistry`・Seed Data）を完了する。
2. Phase 2（User Story 1：一覧・検索・新規登録・`AppShell` `S03` 追加・Dev Portal）をテスト込みで完了する。
3. Phase 3（User Story 2：名称更新）→ Phase 4（User Story 3：2参照先チェック付き削除）を順に積み上げる。
4. Phase 5（型チェック・`S01`/`S02` 回帰含む全テスト＆カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
