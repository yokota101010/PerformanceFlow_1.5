# 実装計画書 (Implementation Plan): 発注先管理 (S03)

**Branch**: `003-partner-management` | **画面ID**: `S03` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/partner-management.ts](./contracts/partner-management.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

外注先（ビジネスパートナー）会社マスタである `発注先`（`Partner`）の登録・一覧参照（部分一致リアルタイム検索含む）・名称更新・2テーブル参照整合性チェック付き削除を提供する `S03` 発注先管理画面を、`S01`・`S02` で構築済みの DDD 3層アーキテクチャおよびブラウザ完結型 SPA 基盤上へ拡張実装する。

書き込み系を `PartnerManagementUseCase` / `PartnerManagementService`、読み込み系を `PartnerListQuery` / `PartnerListQueryService` へ分離し、単調増加ID採番（`BP001`〜`BP999`）、発注先名の一意制約（UQ1：前後トリム後完全一致・大小/全半角区別・更新時自身除外）、および `要員`・`発注` の2参照先をすべて明示する削除可否検証を `Partner` ドメインクラスへカプセル化する。あわせて、本番共通シェル（`AppShell.tsx`）に `S03: 発注先管理` を追加し、Dev Portal（`src/dev/`）へ `S03` 実画面・プレイグラウンド導線を統合する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.8（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite 6, `vite-plugin-singlefile`（`S01`・`S02` 共通基盤を再利用）
- **Routing**: React State ベースの上部共通ナビゲーションバー（`AppShell.tsx`、`S01` / `S02` / `S03`、初回表示 `S01`、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（単一キー `performanceflow:partners` に `{ version, lastSequence, items }` アトミック保存、本番初回0件）＋ インメモリ（テスト用）。`RepositoryRegistry` 経由で一元切替。アクセス例外・破損JSON時はインメモリフォールバック＋警告通知
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（正本 Seed Data 共通フィクスチャ活用、カバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 一覧表示・部分一致リアルタイム検索・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、`Partner` の全属性は独立、単調増加ID採番（`BP001`〜`BP999`・再利用禁止）、名称 UQ1（前後トリム後完全一致・大小/全半角区別・自身除外）、削除時は2参照先すべてを明示検証、`import.meta.env.DEV` による `src/dev/` 本番除外
- **Scale/Scope**: 対象画面 `S03`（および `AppShell` へ `S03` 追加）、主対象集約 `Partner`（最大999件）、参照専用集約 `Member` / `Order`

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/models/Partner.ts` は純粋な TypeScript のみ。UQ1 検証および 2 参照先削除検証をすべて `Partner` クラスへカプセル化。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `PartnerManagementService` は `Partner` のみ書き込み、`MemberRepository` / `OrderRepository` は参照専用。一覧・検索は `PartnerListQueryService` へ分離。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | `Partner` の全属性は独立で永続化対象。参照先 Seed Data（`Order`）も論理従属カラム（`合計工数`・`合計発注額`）を除外し独立属性のみ投入。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`Partner`, `partnerId`, `partnerName`, `Member`, `Order`）、定義域（`BP001`〜`BP999`）、UQ1、FK参照2種に完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | 全新設リポジトリを `RepositoryRegistry.ts` へ一元登録。`types.ts`（純粋 interface）・`Partner.ts`（`implements PartnerProps`）・`index.ts`（バレル）・`PARTNER_ERROR_CODES` 定数管理を徹底。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` に正本 Seed Data（`BP001`/`BP002`、要員5名、発注8件の独立属性）を追加。単体・結合・UIテストで全FR/AC・境界値を網羅。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/PartnerManagementPlayground.tsx` を追加し `DevPortalApp.tsx` から接続。本番ビルドでは `import.meta.env.DEV` ガードにより完全除外。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `AppShell.tsx` への `S03` 追加は React State ベース。`LocalStoragePartnerRepository` も例外・破損JSON時の安全フォールバックを実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 発注先登録・更新・参照整合チェック付き削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as PartnerForm
  participant App as PartnerManagementService
  participant Domain as Partner
  participant PartnerRepo as PartnerRepository
  participant MemberRepo as MemberRepository
  participant OrderRepo as OrderRepository

  User->>UI: 新規登録 / 更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>PartnerRepo: findAll および nextIdentity
    App->>Domain: Partner.validateUniqueName
    App->>Domain: Partner.create
    App->>PartnerRepo: save
  else 更新
    App->>PartnerRepo: findById および findAll
    App->>Domain: Partner.validateUniqueName
    App->>Domain: partner.withPartnerName
    App->>PartnerRepo: save
  else 削除
    App->>PartnerRepo: findById
    App->>MemberRepo: existsByPartnerId
    App->>OrderRepo: existsByPartnerId
    App->>Domain: Partner.validateDeletable
    App->>PartnerRepo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 発注先一覧・部分一致検索（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as PartnerForm
  participant Query as PartnerListQueryService
  participant Domain as Partner
  participant PartnerRepo as PartnerRepository

  User->>UI: 画面表示 / 検索キーワード入力
  UI->>Query: list(criteria)
  Query->>PartnerRepo: findAll
  Query->>Domain: partner.matchesKeyword(keyword)
  Query-->>UI: partnerId昇順の該当一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/partner-management.ts](./contracts/partner-management.ts) を参照すること。

- **Domain Models**: `PartnerProps`, `MemberProps`, `OrderProps` (`types.ts`), `Partner` (`Partner.ts`), `PartnerDomainError` / `PARTNER_ERROR_CODES` (`PartnerErrors.ts`)
- **Domain Repositories**: `PartnerRepository`, `MemberRepository`（参照専用）, `OrderRepository`（参照専用）
- **Application UseCase / Query**: `PartnerManagementUseCase`, `PartnerListQuery`, `PartnerManagementService`, `PartnerListQueryService`
- **Infrastructure Persistence**: `InMemoryPartnerRepository`, `LocalStoragePartnerRepository`, `InMemoryMemberRepository`, `LocalStorageMemberRepository`, `InMemoryOrderRepository`, `LocalStorageOrderRepository`, `RepositoryRegistry` 拡張
- **Infrastructure UI**: `PartnerForm.tsx`, `AppShell.tsx`（`S03` ナビゲーション追加）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/003-partner-management/
├── spec.md                               # 機能仕様書 (/speckit-specify)
├── plan.md                               # 本実装計画書 (/speckit-plan)
├── research.md                           # Phase 0 技術決定記録
├── data-model.md                         # Phase 1 エンティティ・制約・永続化設計
├── quickstart.md                         # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── partner-management.ts             # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                   # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                              # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root — S03 新規・更新ファイル)

```text
src/
├── domain/
│   ├── models/
│   │   ├── types.ts                                     # [更新] PartnerProps / MemberProps / OrderProps 追加
│   │   ├── PartnerErrors.ts                             # [新規] PARTNER_ERROR_CODES・PartnerDomainError
│   │   ├── Partner.ts                                   # [新規] Partner 具象エンティティクラス
│   │   └── index.ts                                     # [更新] Partner 関連再エクスポート追加
│   └── repositories/
│       ├── PartnerRepository.ts                         # [新規]
│       ├── MemberRepository.ts                          # [新規] 参照専用
│       ├── OrderRepository.ts                           # [新規] 参照専用
│       └── index.ts                                     # [更新]
├── application/
│   ├── usecases/
│   │   ├── PartnerManagementUseCase.ts                  # [新規]
│   │   ├── PartnerListQuery.ts                          # [新規]
│   │   └── index.ts                                     # [更新]
│   ├── services/
│   │   └── PartnerManagementService.ts                  # [新規]
│   └── queries/
│       └── PartnerListQueryService.ts                   # [新規]
├── infrastructure/
│   ├── persistence/
│   │   ├── storageKeys.ts                               # [更新] PARTNERS / MEMBERS / ORDERS キー追加
│   │   ├── InMemoryPartnerRepository.ts                 # [新規]
│   │   ├── LocalStoragePartnerRepository.ts             # [新規]
│   │   ├── InMemoryMemberRepository.ts                  # [新規]
│   │   ├── LocalStorageMemberRepository.ts              # [新規]
│   │   ├── InMemoryOrderRepository.ts                   # [新規]
│   │   ├── LocalStorageOrderRepository.ts               # [新規]
│   │   └── RepositoryRegistry.ts                        # [更新] Partner 関連登録・Seed/クリア/状態観測対応
│   └── ui/
│       ├── AppShell.tsx                                 # [更新] S03: 発注先管理をナビゲーションへ追加
│       └── PartnerForm.tsx                              # [新規] S03 発注先管理画面
└── dev/
    ├── DevPortalApp.tsx                                 # [更新] S03 実画面・プレイグラウンド導線追加
    └── PartnerManagementPlayground.tsx                  # [新規] 003-partner-management プレイグラウンド

tests/
├── fixtures/
│   └── seedData.ts                                      # [更新] SEED_PARTNERS / SEED_MEMBERS / SEED_ORDERS 追加
├── unit/
│   └── domain/
│       └── Partner.test.ts                              # [新規]
└── integration/
    ├── application/
    │   ├── PartnerManagementService.test.ts             # [新規]
    │   └── PartnerListQueryService.test.ts              # [新規]
    ├── infrastructure/
    │   └── LocalStoragePartnerRepository.test.ts        # [新規]
    └── ui/
        ├── PartnerForm.test.tsx                         # [新規]
        └── AppNavigation.test.tsx                       # [更新] S01 ⇔ S02 ⇔ S03 切替検証追加
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節および `S01`・`S02` で確立した DDD 3層・`AppShell`・`src/dev/` 隔離構成をそのまま拡張する。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
