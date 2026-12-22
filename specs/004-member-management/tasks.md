---
description: "S04 (004-member-management: 要員管理) 実装タスク一覧"
---

# タスク一覧 (Tasks): 要員管理 (S04)

**Input**: `/specs/004-member-management/` 配下の設計ドキュメント

**Prerequisites**: `plan.md` (必須), `spec.md` (必須), `data-model.md`, `contracts/member-management.ts`, `research.md`, `quickstart.md`
**正本参照**: `.specify/memory/constitution.md` (v2.6.0), `.specify/memory/domain-model.md`, `.specify/memory/ubiquitous-language.md`, `.specify/memory/crud-matrix.md`

**Tests**: **必須 (MANDATORY)** — 憲法 5.2・6 章に基づき、すべてのドメインモデル・ユースケース・リポジトリ・UIコンポーネント・本番ナビゲーションに対して自動テスト（正本 Seed Data 活用・境界値/異常系網羅・主要ビジネスロジックのカバレッジ90%以上）を作成する。

**Organization**: ユーザーストーリー単位（US1: 一覧・検索/所属会社フィルタ・新規登録・ナビゲーション / US2: 氏名更新〔要員ID・所属会社ID不変〕 / US3: 2参照先チェック付き削除）で独立して実装・テストできるようフェーズ分割している。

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

**Purpose**: `S01`〜`S03` 構築済み基盤上で、全ユーザーストーリーが依存する `Member` ドメイン型・エラー定義・既存 `MemberRepository` の後方互換 CRUD 拡張・参照専用 2 リポジトリ新設・`RepositoryRegistry` 拡張・正本 Seed Data フィクスチャを整備する

**⚠️ CRITICAL**: このフェーズ完了前はユーザーストーリー（US1〜US3）の実装に着手しないこと

- [X] T001 [P] `.specify/memory/domain-model.md` の Seed Data（`MemberMonthlyRate`: 10件、`OrderDetail`: 20件 — いずれも独立属性のみ）を既存 `SEED_PARTNERS`・`SEED_MEMBERS` とあわせて共通テストフィクスチャへ追加する (`tests/fixtures/seedData.ts`)
- [X] T002 [P] 純粋なデータ契約インターフェース（`MemberMonthlyRateProps`, `OrderDetailProps`）およびドメインエラーコード定数／エラークラス（`MEMBER_ERROR_CODES`, `MemberDomainError`）を作成する (`src/domain/models/types.ts`, `src/domain/models/MemberErrors.ts`)
- [X] T003 `Member` 具象エンティティクラス基本構造（`implements MemberProps`・全プロパティ `readonly`、`data-model.md` の `Member.memberId`・`Member.partnerId`・`Member.memberName` 制約検証、`validatePartnerExists`・`formatMemberId`・`parseSequence`・`matchesCriteria`）を作成しバレルファイルへ追加する (`src/domain/models/Member.ts`, `src/domain/models/index.ts`)
- [X] T004 [P] 既存 `MemberRepository` を S03 互換維持（`existsByPartnerId` / `findByPartnerId`）のまま完全 CRUD 契約へ拡張し、参照専用の `MemberMonthlyRateRepository`・`OrderDetailRepository` を新設してバレルファイルへ追加する (`src/domain/repositories/MemberRepository.ts`, `src/domain/repositories/MemberMonthlyRateRepository.ts`, `src/domain/repositories/OrderDetailRepository.ts`, `src/domain/repositories/index.ts`)
- [X] T005 [P] ストレージ定数キーを追加し、`InMemoryMemberRepository` を拡張（`data-model.md` の `Member.memberId` 単調増加採番・削除時カウンタ維持・S03 互換維持）するとともに、インメモリ参照専用 2 リポジトリ（`data-model.md` の `MemberMonthlyRate.memberId` および `OrderDetail.memberId` 存在確認対応）を作成する (`src/infrastructure/persistence/storageKeys.ts`, `src/infrastructure/persistence/InMemoryMemberRepository.ts`, `src/infrastructure/persistence/InMemoryMemberMonthlyRateRepository.ts`, `src/infrastructure/persistence/InMemoryOrderDetailRepository.ts`)
- [X] T006 [P] `LocalStorageMemberRepository` を拡張（単一キー `{ version, lastSequence, items }` アトミック永続化・S03 旧形式からの後方互換ロード・本番初回0件・`data-model.md` の `Member.memberId` 単調増加採番・例外/破損JSONフォールバック＆警告状態保持）し、LocalStorage 参照専用 2 リポジトリ（`data-model.md` の `MemberMonthlyRate.memberId` および `OrderDetail.memberId` 参照）を作成する (`src/infrastructure/persistence/LocalStorageMemberRepository.ts`, `src/infrastructure/persistence/LocalStorageMemberMonthlyRateRepository.ts`, `src/infrastructure/persistence/LocalStorageOrderDetailRepository.ts`)
- [X] T007 `RepositoryRegistry` へ `MemberMonthlyRate`・`OrderDetail` の取得・切替・Seed 投入（`seedMembers`）・クリア・状態観測メソッド（`getMemberStorageStatus` / `getMemberLastSequence` / `inspectLocalStorage` 拡張）を統合する（他箇所でのリポジトリ直接 `new` 禁止を維持） (`src/infrastructure/persistence/RepositoryRegistry.ts`)
- [X] T008 [P] アプリケーション層抽象インターフェース（`MemberManagementUseCase`・Command DTOs〔`UpdateMemberCommand` は `memberId` / `memberName` のみ〕・`MemberListQuery`・`MemberListItem`・`SearchMembersCriteria`）を作成しバレルファイルへ追加する (`src/application/usecases/MemberManagementUseCase.ts`, `src/application/usecases/MemberListQuery.ts`, `src/application/usecases/index.ts`)
- [X] T009 `LocalStorageMemberRepository` の初回0件・自動保存/復元・S03 旧形式からの後方互換ロード・単調増加採番永続化・シード投入時カウンタ同期・採番上限・破損 JSON / アクセス例外フォールバック・2参照リポジトリ復元を検証する結合テストを作成する (`tests/integration/infrastructure/LocalStorageMemberRepository.test.ts`)

**Checkpoint**: 基盤準備完了（S03 既存テストも回帰なし） — 以降、US1 → US2 → US3 の順に独立して実装・テスト可能

---

## Phase 2: User Story 1 - 要員の一覧参照・検索と新規登録 (Priority: P1) 🎯 MVP

**Goal**: 登録済み要員の `memberId` 昇順・発注先名結合済み一覧表示、4項目（`memberId`/`memberName`/`partnerId`/`partnerName`）部分一致検索＋所属会社フィルタ、所属会社 FK 存在検証かつ単調増加自動採番による新規登録（同姓同名許容・発注先0件時登録不可案内）、本番上部ナビゲーション（`S04` 追加）、および Dev Portal 検証環境を提供する

**Independent Test**: 初回0件＆発注先0件案内、Seed Data（`BP001`/`BP002`・`MEM001`〜`MEM005`）投入状態で昇順一覧（発注先名付き）・4項目部分一致検索＆所属会社フィルタ・新規登録（`MEM006`）・同姓同名警告なし許容・不在 `partnerId` 拒否・バリデーションエラー拒否（連番非消費）、および `AppShell` の `S01`〜`S04` 切替を単体で検証できる

### Tests for User Story 1 (MANDATORY)

- [X] T010 [P] [US1] `Member` ドメイン単体テスト（`data-model.md` の `Member.memberId` 形式境界 `MEM001`/`MEM999`/`MEM000`/`MEM1000`・`Member.partnerId` 形式境界 `BP001`/`BP999`/`BP000`・`Member.memberName` 前後空白トリム/1・255・256文字境界・`validatePartnerExists`・`formatMemberId`/`parseSequence`・`matchesCriteria` の4項目部分一致＆所属会社フィルタAND判定）を作成する (`tests/unit/domain/Member.test.ts`)
- [X] T011 [P] [US1] `MemberListQueryService` 結合テスト（初回0件・`memberId` 昇順および発注先名結合・未登録発注先フォールバック表記・単一取得・4項目部分一致検索・大小/全半角区別・所属会社フィルタ単独およびキーワードAND絞り込み・検索0件・副作用ゼロ確認）を作成する (`tests/integration/application/MemberListQueryService.test.ts`)
- [X] T012 [P] [US1] `MemberManagementService.register` 結合テスト（初回 `MEM001`・正本 Seed Data からの `MEM006` 自動採番・同姓同名即時許容〔同一/異所属会社〕・存在しない `partnerId` 拒否 `PARTNER_NOT_FOUND`・不正ID/空文字/空白/256文字拒否時の連番非消費・採番上限 `MEM999` 超過エラー）を作成する (`tests/integration/application/MemberManagementService.test.ts`)
- [X] T013 [P] [US1] `MemberForm` UI結合テスト（初期0件＆発注先0件時の登録不可案内・Seed Data 一覧の発注先名付き表示・検索欄および所属会社フィルタによるリアルタイム絞り込み・新規登録・同姓同名登録・未選択/エラー表示・ストレージフォールバック警告表示）を作成する (`tests/integration/ui/MemberForm.test.tsx`)
- [X] T014 [P] [US1] 本番共通上部ナビゲーションコンポーネント（`AppShell`）に `S04: 要員管理` の切替・往復遷移テストを追加する (`tests/integration/ui/AppNavigation.test.tsx`)

### Implementation for User Story 1

- [X] T015 [P] [US1] `MemberListQueryService`（`RepositoryRegistry.getMemberRepository()` および `getPartnerRepository()` 経由で取得、昇順一覧＋発注先名結合・未登録発注先フォールバック・単一取得・`Member.matchesCriteria` による検索/フィルタ、副作用ゼロ）を実装する (`src/application/queries/MemberListQueryService.ts`)
- [X] T016 [US1] `MemberManagementService` の `register` メソッド（`RepositoryRegistry` 経由、`data-model.md` の `Member.partnerId` 形式/FK存在検証および `Member.memberName` 事前検証の後に `nextIdentity()` で `Member.memberId` 単調増加採番・`Member.create`・保存）を実装する (`src/application/services/MemberManagementService.ts`)
- [X] T017 [US1] `MemberForm` UI コンポーネント（既存 `PartnerListQuery` 再利用による所属会社選択肢＆フィルタ・検索欄・発注先名付き `memberId` 昇順一覧テーブル・新規登録フォーム・発注先0件時の登録不可案内・空状態/検索0件メッセージ・エラー/ストレージ警告バナー）を実装する (`src/infrastructure/ui/MemberForm.tsx`)
- [X] T018 [US1] 本番共通上部ナビゲーションバーコンポーネント `AppShell` へ `S04: 要員管理` を追加する（初回表示 `S01` 維持） (`src/infrastructure/ui/AppShell.tsx`)
- [X] T019 [US1] `DevPortalApp.tsx` へ `S04` 実画面・プレイグラウンド導線を追加し、`004-member-management` 専用プレイグラウンド（JSON入力実行・戻り値/リポジトリ/LocalStorage状態可視化・要員系正本 Seed Data 4テーブル投入ボタン・LocalStorage クリアボタン）を実装する (`src/dev/DevPortalApp.tsx`, `src/dev/MemberManagementPlayground.tsx`)

**Checkpoint**: User Story 1 単体で全自動テスト通過、MVP として一覧・検索/フィルタ・新規登録・本番ナビゲーション・Dev Portal 動作が完了していること

---

## Phase 3: User Story 2 - 要員氏名の更新 (Priority: P2)

**Goal**: 既存要員の `memberId` および `partnerId` を登録後不変のまま維持しつつ、文字数・空白トリミング制約を検証して `memberName` のみを更新できる（同姓同名許容・Option C 準拠）

**Independent Test**: `MEM001` の氏名更新成功・`memberId` および `partnerId`（`BP001`）不変確認、他要員（`MEM002`）と同姓同名への更新即時許容、空文字/256文字エラー拒否、存在しない `MEM999` への更新エラー、および編集画面での `要員ID`・`所属会社` 読み取り専用表示を単体で検証できる

### Tests for User Story 2 (MANDATORY)

- [X] T020 [P] [US2] `Member.withMemberName` の不変インスタンス生成（`memberId`・`partnerId` 不変保持）および `data-model.md` の `Member.memberName` バリデーション単体テストを追加する (`tests/unit/domain/Member.test.ts`)
- [X] T021 [P] [US2] `MemberManagementService.update` 結合テスト（氏名更新・`memberId`/`partnerId` 不変・同姓同名許容・不正名称エラー・存在しないIDエラー `MEMBER_NOT_FOUND`）を追加する (`tests/integration/application/MemberManagementService.test.ts`)
- [X] T022 [P] [US2] `MemberForm` 編集フロー UI結合テスト（編集モード切替・`要員ID` および `所属会社` 読取専用表示・氏名更新成功・キャンセル・バリデーションエラー時の状態維持）を追加する (`tests/integration/ui/MemberForm.test.tsx`)

### Implementation for User Story 2

- [X] T023 [US2] `Member.withMemberName` および `MemberManagementService.update`（`data-model.md` の `Member.memberId`・`Member.partnerId` 不変、`Member.memberName` 検証をドメイン層へ委譲）を実装する (`src/domain/models/Member.ts`, `src/application/services/MemberManagementService.ts`)
- [X] T024 [US2] `MemberForm` へインライン編集UI（`要員ID`・`所属会社` 読取専用表示と補足案内・`氏名` 編集・保存・キャンセル）を追加し、プレイグラウンドへ `update` シミュレーション操作を連携する (`src/infrastructure/ui/MemberForm.tsx`, `src/dev/MemberManagementPlayground.tsx`)

**Checkpoint**: User Story 1 および User Story 2 が独立してすべて動作・テスト通過すること

---

## Phase 4: User Story 3 - 参照整合性チェック付きの要員削除 (Priority: P3)

**Goal**: `要員別月単価` および `注文明細` の両方が0件の要員のみ確認ステップ付きで安全に削除し、片方または両方に参照が存在する場合は該当する参照先をすべて明示して削除を拒否し、削除後も単調増加採番を維持する

**Independent Test**: 正本 Seed Data の `MEM001`（両方あり→双方明示拒否）、要員別月単価のみあり（要員別月単価のみ明示拒否）、注文明細のみあり（注文明細のみ明示拒否）、両方0件の `MEM006`（削除成功→次登録 `MEM007` 単調増加）を単体で検証できる

### Tests for User Story 3 (MANDATORY)

- [X] T025 [P] [US3] `Member.validateDeletable` 単体テスト（両方 `true` で双方明示・要員別月単価のみ `true` で単価のみ明示・注文明細のみ `true` で注文明細のみ明示・両方 `false` で通過）を追加する (`tests/unit/domain/Member.test.ts`)
- [X] T026 [P] [US3] `MemberManagementService.delete` 結合テスト（正本 Seed Data `MEM001` の双方明示拒否、単価履歴のみ/注文明細のみ各拒否、未使用 `MEM006` 削除成功→次登録 `MEM007` 単調増加、存在しない `MEM999` 削除エラー `MEMBER_NOT_FOUND`）を追加する (`tests/integration/application/MemberManagementService.test.ts`)
- [X] T027 [P] [US3] `MemberForm` 削除確認フロー UI結合テスト（削除確認ステップ表示・キャンセル・両方参照あり `MEM001` の双方明示エラー表示・未使用要員削除成功）を追加する (`tests/integration/ui/MemberForm.test.tsx`)

### Implementation for User Story 3

- [X] T028 [US3] `Member.validateDeletable` および `MemberManagementService.delete`（`RepositoryRegistry` 経由で `data-model.md` の `MemberMonthlyRate.memberId` および `OrderDetail.memberId` 存在確認を並列取得しドメイン層へ委譲、採番カウンタ維持）を実装する (`src/domain/models/Member.ts`, `src/application/services/MemberManagementService.ts`)
- [X] T029 [US3] `MemberForm` へ確認ステップ付き削除UIを追加し、プレイグラウンドへ `delete` シミュレーション操作を連携する (`src/infrastructure/ui/MemberForm.tsx`, `src/dev/MemberManagementPlayground.tsx`)

**Checkpoint**: User Story 1・2・3 すべてが独立して動作・全自動テスト通過すること

---

## Phase 5: Polish & Cross-Cutting Concerns (仕上げ・品質ゲート検証)

**Purpose**: 静的型安全性・憲法規約・`S01`〜`S03` 回帰含む全テストおよびカバレッジ90%以上・本番 singlefile ビルドおよび `src/dev/` 隔離の最終検証を行う

- [X] T030 [P] 静的型チェック（`npx tsc --noEmit`）を実行し、ソースコード内に `any`・`@ts-ignore`・`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` が存在しないことを確認する (`src/`, `tests/`)
- [X] T031 全自動テスト（`S01` + `S02` + `S03` + `S04`）およびカバレッジ測定（`npm run test:coverage`）を実行し、全テスト合格および主要ビジネスロジックのカバレッジ90%以上を確認する (`tests/`)
- [X] T032 本番ビルド（`npm run build`）を実行し、`dist/index.html` の単一HTMLバンドル出力および `src/dev/`（`DevPortalApp` / 各プレイグラウンド）が本番成果物へ混入していないことを確認する (`dist/index.html`)
- [X] T033 検証手順と実測結果を照合し、必要に応じて `specs/004-member-management/quickstart.md` を最新化する (`specs/004-member-management/quickstart.md`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Foundational)**: 依存なし — 全ユーザーストーリー（Phase 2〜4）をブロック
- **Phase 2 (US1 / P1)**: Phase 1 完了に依存 — MVP 中核（一覧・検索/所属会社フィルタ・新規登録・本番ナビゲーション・Dev Portal）
- **Phase 3 (US2 / P2)**: Phase 2 完了後に実施（`MemberForm.tsx` / `MemberManagementService.ts` を拡張）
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
T010 [P] [US1] tests/unit/domain/Member.test.ts
T011 [P] [US1] tests/integration/application/MemberListQueryService.test.ts
T012 [P] [US1] tests/integration/application/MemberManagementService.test.ts
T013 [P] [US1] tests/integration/ui/MemberForm.test.tsx
T014 [P] [US1] tests/integration/ui/AppNavigation.test.tsx
```

---

## Implementation Strategy

### MVP First (Phase 1 → Phase 2)

1. Phase 1（`Member` ドメイン型・既存 `MemberRepository` 拡張・参照専用 2 リポジトリ新設・`RepositoryRegistry`・Seed Data）を完了する。
2. Phase 2（User Story 1：一覧・検索/所属会社フィルタ・新規登録・`AppShell` `S04` 追加・Dev Portal）をテスト込みで完了する。
3. Phase 3（User Story 2：氏名更新〔要員ID・所属会社ID不変〕）→ Phase 4（User Story 3：2参照先チェック付き削除）を順に積み上げる。
4. Phase 5（型チェック・`S01`〜`S03` 回帰含む全テスト＆カバレッジ90%以上・`dist/index.html` 本番隔離検証）で全品質ゲートを確定する。
