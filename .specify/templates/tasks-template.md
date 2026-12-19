---
description: "PerformanceFlow 用タスク一覧テンプレート（constitution.md v2.6.0 準拠・自動テスト必須）"
---

# タスク一覧 (Tasks): [FEATURE NAME]

**Input**: `/specs/[###-feature-name]/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md`, `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・UIコンポーネントに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・ビジネスロジックのカバレッジ目安90%以上）を作成する。

**Organization**: ユーザーストーリー単位（P1, P2, P3...）で独立して実装・テストできるようフェーズ分割する。

---

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: 並列実行可能（異なるファイルであり、未完了タスクへの依存がない）
- **[Story]**: ユーザーストーリーフェーズ内のタスクに必須（例: `[US1]`, `[US2]`）。Setup / Foundational / Polish には付与しない
- 必ず具体的なファイルパスを記載する
- `data-model.md` に制約付きフィールドがある場合は、実装タスク内に `data-model.md` の `Entity.field` を明示引用する

## Path Conventions

- **Domain**: `src/domain/models/`, `src/domain/value-objects/`, `src/domain/repositories/`, `src/domain/services/`
- **Application**: `src/application/usecases/`, `src/application/services/`, `src/application/queries/`
- **Infrastructure**: `src/infrastructure/persistence/`, `src/infrastructure/ui/`
- **Dev Portal (隔離)**: `src/dev/`（`import.meta.env.DEV` ガード必須）
- **Tests**: `tests/fixtures/`, `tests/unit/`, `tests/integration/`

<!--
  ============================================================================
  IMPORTANT: 以下のタスクはサンプル雛形である。
  /speckit-tasks 実行時は、必ず spec.md / plan.md / data-model.md / contracts/ に
  基づく実プロジェクトの具体的なタスクへすべて置き換え、サンプルを残さないこと。
  ============================================================================
-->

---

## Phase 1: Setup (プロジェクト基盤・共有設定)

**Purpose**: 未構築の場合のプロジェクト初期化・ツール設定（既存基盤がある場合は差分確認・設定追加のみ）

- [ ] T001 プロジェクト構造・TypeScript strict 設定（`any` 禁止）・Vite + `vite-plugin-singlefile`（`base: './'`）構成を確認・整備する (`vite.config.ts`, `tsconfig.json`)
- [ ] T002 [P] Vitest / React Testing Library およびカバレッジ測定設定を確認・整備する (`package.json`, `vitest.config.ts`)

---

## Phase 2: Foundational (全ストーリー共通の前提基盤)

**Purpose**: いずれのユーザーストーリー実装よりも先に完了している必要がある共有コンポーネント・フィクスチャ

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリーの実装に着手しないこと

- [ ] T003 `.specify/memory/domain-model.md` の Seed Data に準拠した共通テストフィクスチャを整備する（独立・物理従属は初期投入用、論理従属はアサーション期待値用に分離） (`tests/fixtures/seedData.ts`)
- [ ] T004 [P] 対象エンティティのデータ契約インターフェースとバレルファイルを整備する (`src/domain/models/types.ts`, `src/domain/models/index.ts`)
- [ ] T005 [P] ドメイン層リポジトリインターフェースを定義する (`src/domain/repositories/[EntityName]Repository.ts`)
- [ ] T006 インメモリ / LocalStorage リポジトリ具象実装（`LocalStorage` 例外時の安全フォールバック含む）を実装する (`src/infrastructure/persistence/InMemory[EntityName]Repository.ts`, `src/infrastructure/persistence/LocalStorage[EntityName]Repository.ts`)
- [ ] T007 `RepositoryRegistry` へ対象リポジトリの取得メソッドを登録し、直接 `new` なしで切り替え可能にする (`src/infrastructure/persistence/RepositoryRegistry.ts`)

**Checkpoint**: 基盤準備完了 — 以降、ユーザーストーリー単位で実装・検証を開始可能

---

## Phase 3: User Story 1 - [タイトル] (Priority: P1) 🎯 MVP

**Goal**: [このストーリーで提供する業務価値・機能の概要]

**Independent Test**: [このストーリー単体で検証できる具体的な確認基準]

### Tests for User Story 1 (MANDATORY - 先行または仕様ベースで全経路網羅)

> **NOTE**: 外部仕様（Given-When-Then）の正常系・異常系・境界値を網羅し、`tests/fixtures/seedData.ts` を使用する。論理従属項目はリポジトリ保存せず算出結果のアサーションで検証すること。

- [ ] T008 [P] [US1] ドメインエンティティ／ドメインサービスの単体テスト（制約検証・導出ロジック・不変性）を作成する (`tests/unit/domain/[EntityName].test.ts`)
- [ ] T009 [P] [US1] UseCase / QueryService の結合テスト（Seed Data 状態からの遷移・異常系・境界値）を作成する (`tests/integration/application/[Feature]Service.test.ts`)
- [ ] T010 [P] [US1] UIコンポーネントの表示・単一操作テストを作成する (`tests/integration/ui/[EntityName]Form.test.tsx`)

### Implementation for User Story 1

- [ ] T011 [P] [US1] `[EntityName]` 具象エンティティクラスを実装し、`data-model.md` の制約・導出ロジック（例: `Entity.field`）をカプセル化する (`src/domain/models/[EntityName].ts`)
- [ ] T012 [P] [US1] 複数集約にまたがる検証・導出ドメインサービスを実装する（該当する場合） (`src/domain/services/[Name]DomainService.ts`)
- [ ] T013 [US1] Command DTO および UseCase / Query 抽象インターフェースを定義する (`src/application/usecases/[Feature]UseCase.ts`)
- [ ] T014 [US1] アプリケーションサービス（`*Service` または `*QueryService`）を実装する（`RepositoryRegistry` 経由でリポジトリ取得、単一集約原則・Query副作用ゼロを遵守） (`src/application/services/[Feature]Service.ts`)
- [ ] T015 [US1] UIコンポーネント（`*Form.tsx` または `*View.tsx`）を実装する (`src/infrastructure/ui/[EntityName]Form.tsx`)
- [ ] T016 [US1] 開発ポータル（Dev Portal）へ本ユースケースへのリンクおよび検証用プレイグラウンド（入力・実行・結果/LocalStorage可視化・リセットボタン）を追加する (`src/dev/[Feature]Playground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過および Dev Portal での独立検証が完了していること

---

## Phase 4: User Story 2 - [タイトル] (Priority: P2)

**Goal**: [このストーリーで提供する業務価値・機能の概要]

**Independent Test**: [このストーリー単体で検証できる具体的な確認基準]

### Tests for User Story 2 (MANDATORY)

- [ ] T017 [P] [US2] User Story 2 のドメイン・ユースケース・UI テストを追加する (`tests/integration/application/[Feature]Service.test.ts`, `tests/integration/ui/[EntityName]Form.test.tsx`)

### Implementation for User Story 2

- [ ] T018 [US2] User Story 2 に対応するドメインメソッド・サービス・UI操作を実装する (`src/domain/models/[EntityName].ts`, `src/application/services/[Feature]Service.ts`, `src/infrastructure/ui/[EntityName]Form.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase N: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 憲法チェック・型安全性・カバレッジ・本番ビルド隔離の最終確認

- [ ] TXXX [P] 静的型チェック（`npx tsc --noEmit`）および `any` / `@ts-ignore` / リポジトリ直接 `new` が存在しないことを確認する
- [ ] TXXX 全自動テストおよびカバレッジ測定を実行し、主要ビジネスロジックのカバレッジ90%以上・Seed Data の網羅性を確認する
- [ ] TXXX 本番ビルド（`npm run build`）を実行し、`vite-plugin-singlefile` 出力および `src/dev/` が `import.meta.env.DEV` により本番成果物から除外されていることを確認する
- [ ] TXXX `quickstart.md` に沿った検証手順を確認し、必要事項を更新する (`specs/[###-feature-name]/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: 依存なし — 即開始可能
- **Foundational (Phase 2)**: Setup 完了に依存 — 全ユーザーストーリーをブロック
- **User Stories (Phase 3+)**: Foundational 完了に依存 — 優先度順（P1 → P2 → P3）または並列で進行
- **Polish (Final Phase)**: 対象ストーリー完了に依存

### Within Each User Story

- テスト（仕様ベース）→ ドメインモデル／ドメインサービス → UseCase/Service/QueryService → UIコンポーネント → Dev Portal プレイグラウンド
- バレルファイル（`src/domain/models/index.ts` 等）経由でのインポートを維持

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1（Setup）および Phase 2（Foundational）を完了する
2. Phase 3（User Story 1）をテスト込みで完了する
3. **STOP & VALIDATE**: 単体・結合・UIテストおよびカバレッジ・Dev Portal での独立動作を検証する
4. 問題なければ次ストーリー（P2, P3...）へ段階的に拡張する
