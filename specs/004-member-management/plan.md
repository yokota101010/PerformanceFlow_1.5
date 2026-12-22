# 実装計画書 (Implementation Plan): 要員管理 (S04)

**Branch**: `004-member-management` | **画面ID**: `S04` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` ワークフローによって作成された。関連設計成果物として [research.md](./research.md)・[data-model.md](./data-model.md)・[contracts/member-management.ts](./contracts/member-management.ts)・[quickstart.md](./quickstart.md) を参照すること。

---

## 1. 概要 (Summary)

外注先（`発注先`）に所属する外部要員マスタである `要員`（`Member`）の登録・一覧参照（所属会社名結合・4項目部分一致検索・所属会社フィルタ含む）・氏名更新（要員IDおよび所属会社IDは登録後不変）・2テーブル参照整合性チェック付き削除を提供する `S04` 要員管理画面を、`S01`〜`S03` で構築済みの DDD 3層アーキテクチャおよびブラウザ完結型 SPA 基盤上へ拡張実装する。

書き込み系を `MemberManagementUseCase` / `MemberManagementService`、読み込み系を `MemberListQuery` / `MemberListQueryService` へ分離し、単調増加ID採番（`MEM001`〜`MEM999`）、新規登録時の所属会社 FK 存在検証（`Partner` 参照）、登録後の `memberId` / `partnerId` 不変性（Option C）、同姓同名の即時許容、および `要員別月単価`・`注文明細` の2参照先をすべて明示する削除可否検証を `Member` ドメインクラスへカプセル化する。既存の参照専用 `MemberRepository` は S03 契約を後方互換維持したまま完全 CRUD へ拡張し、本番共通シェル（`AppShell.tsx`）に `S04: 要員管理` を追加、Dev Portal（`src/dev/`）へ `S04` 実画面・プレイグラウンド導線を統合する。

---

## 2. 技術コンテキスト (Technical Context)

- **Language/Version**: TypeScript 5.8（`strict: true`、`any`・`@ts-ignore` 禁止）、Node.js `v24.20.0` / npm `11.19.0`
- **Primary Dependencies**: React 19, Vite 6, `vite-plugin-singlefile`（`S01`〜`S03` 共通基盤を再利用）
- **Routing**: React State ベースの上部共通ナビゲーションバー（`AppShell.tsx`、`S01` / `S02` / `S03` / `S04`、初回表示 `S01`、`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（単一キー `performanceflow:members` に `{ version, lastSequence, items }` アトミック保存・S03 旧形式からの後方互換ロード対応、本番初回0件。参照専用キー `performanceflow:member-monthly-rates` / `performanceflow:order-details` 追加）＋ インメモリ（テスト用）。`RepositoryRegistry` 経由で一元切替。アクセス例外・破損JSON時はインメモリフォールバック＋警告通知
- **Testing**: Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`（正本 Seed Data 共通フィクスチャ活用、カバレッジ90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的 SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 ＋ `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 一覧表示（発注先名結合含む）・リアルタイム検索/フィルタ・登録/更新/削除が体感遅延なく（< 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、`Member` の全属性は独立、単調増加ID採番（`MEM001`〜`MEM999`・再利用禁止）、新規登録時の所属会社 FK 存在検証、登録後の `memberId` / `partnerId` 不変（更新対象は `memberName` のみ）、`memberName` は UQ なし（同姓同名警告なし許容）、削除時は2参照先すべてを明示検証、`import.meta.env.DEV` による `src/dev/` 本番除外
- **Scale/Scope**: 対象画面 `S04`（および `AppShell` へ `S04` 追加）、主対象集約 `Member`（最大999件）、参照専用集約 `Partner` / `MemberMonthlyRate` / `OrderDetail`

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に検証し、Phase 1 設計完了後に再検証済み（すべて PASS）。*

| # | 憲法ゲート項目（`constitution.md` v2.6.0 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | **PASS** | `src/domain/models/Member.ts` は純粋な TypeScript のみ。FK 存在検証（`validatePartnerExists`）、氏名検証、検索照合、2参照先削除検証（`validateDeletable`）をすべて `Member` クラスへカプセル化。 |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | **PASS** | `MemberManagementService` は `Member` のみ書き込み、`PartnerRepository` / `MemberMonthlyRateRepository` / `OrderDetailRepository` は参照専用。一覧・検索・発注先名結合は `MemberListQueryService`（および既存 `PartnerListQueryService`）へ分離。 |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | **PASS** | `Member` の全属性は独立で永続化対象。参照専用 `MemberMonthlyRate`・`OrderDetail` も論理従属属性（`終了年月日`・`発注単価`・`年月`・`発注先ID`・`発注額`）を完全除外し独立属性のみ定義・シード投入。 |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | **PASS** | 公式シンボル（`Member`, `memberId`, `partnerId`, `memberName`, `Partner`, `partnerName`, `MemberMonthlyRate`, `OrderDetail`）、定義域（`MEM001`〜`MEM999`, `BP001`〜`BP999`）、UQ なし、参照先3種に完全準拠。 |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | **PASS** | 既存 `MemberRepository` の拡張および新規参照専用リポジトリ2種を `RepositoryRegistry.ts` へ一元登録。`types.ts`（純粋 interface）・`Member.ts`（`implements MemberProps`）・`index.ts`（バレル）・`MEMBER_ERROR_CODES` 定数管理を徹底。 |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | **PASS** | `tests/fixtures/seedData.ts` に正本 Seed Data（`SEED_MEMBER_MONTHLY_RATES` 10件・`SEED_ORDER_DETAILS` 20件の独立属性）を追加。既存 `SEED_PARTNERS`・`SEED_MEMBERS` と合わせ単体・結合・UIテストで全FR/AC・境界値を網羅。 |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | **PASS** | `src/dev/MemberManagementPlayground.tsx` を追加し `DevPortalApp.tsx` から接続。本番ビルドでは `import.meta.env.DEV` ガードにより完全除外。 |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | **PASS** | `AppShell.tsx` への `S04` 追加は React State ベース。`LocalStorageMemberRepository` は例外・破損JSON時の安全フォールバックおよび S03 旧形式からの後方互換ロードを実装。 |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

### 4.1 要員登録・氏名更新・参照整合チェック付き削除（Command フロー）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as MemberForm
  participant App as MemberManagementService
  participant Domain as Member
  participant PartnerRepo as PartnerRepository
  participant MemberRepo as MemberRepository
  participant RateRepo as MemberMonthlyRateRepository
  participant DetailRepo as OrderDetailRepository

  User->>UI: 新規登録 / 氏名更新 / 削除を実行
  UI->>App: register / update / delete Command
  alt 新規登録
    App->>Domain: Member.validatePartnerId および validateName
    App->>PartnerRepo: findById
    App->>Domain: Member.validatePartnerExists
    App->>MemberRepo: nextIdentity
    App->>Domain: Member.create
    App->>MemberRepo: save
  else 氏名更新_所属会社ID不変
    App->>MemberRepo: findById
    App->>Domain: member.withMemberName
    App->>MemberRepo: save
  else 削除
    App->>MemberRepo: findById
    App->>RateRepo: existsByMemberId
    App->>DetailRepo: existsByMemberId
    App->>Domain: Member.validateDeletable
    App->>MemberRepo: delete
  end
  App-->>UI: 実行結果またはドメインエラー返却
```

### 4.2 要員一覧・発注先名結合・検索/所属会社フィルタ（Query フロー・副作用なし）

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as MemberForm
  participant MemberQry as MemberListQueryService
  participant PartnerQry as PartnerListQueryService
  participant MemberRepo as MemberRepository
  participant PartnerRepo as PartnerRepository
  participant Domain as Member

  User->>UI: 画面表示 / キーワード入力 / 所属会社フィルタ選択
  UI->>PartnerQry: list
  PartnerQry->>PartnerRepo: findAll
  PartnerQry-->>UI: 選択肢用の発注先一覧返却
  UI->>MemberQry: list
  MemberQry->>MemberRepo: findAll
  MemberQry->>PartnerRepo: findAll
  MemberQry->>Domain: member.matchesCriteria
  MemberQry-->>UI: memberId昇順・発注先名結合済みの要員一覧返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

詳細な型契約は [contracts/member-management.ts](./contracts/member-management.ts) を参照すること。

- **Domain Models**: `MemberProps`（既存）, `MemberMonthlyRateProps` / `OrderDetailProps`（`types.ts` へ追加）, `Member`（`Member.ts`）, `MemberDomainError` / `MEMBER_ERROR_CODES`（`MemberErrors.ts`）
- **Domain Repositories**: `MemberRepository`（S03 互換維持＋CRUD拡張）, `MemberMonthlyRateRepository`（参照専用）, `OrderDetailRepository`（参照専用）, `PartnerRepository`（既存参照利用）
- **Application UseCase / Query**: `MemberManagementUseCase`, `MemberListQuery`, `MemberManagementService`, `MemberListQueryService`（既存 `PartnerListQuery` も UI で再利用）
- **Infrastructure Persistence**: `InMemoryMemberRepository` / `LocalStorageMemberRepository`（CRUD・採番・StorageStatus・後方互換拡張）, `InMemoryMemberMonthlyRateRepository`, `LocalStorageMemberMonthlyRateRepository`, `InMemoryOrderDetailRepository`, `LocalStorageOrderDetailRepository`, `RepositoryRegistry` 拡張
- **Infrastructure UI**: `MemberForm.tsx`, `AppShell.tsx`（`S04` ナビゲーション追加）

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/004-member-management/
├── spec.md                               # 機能仕様書 (/speckit-specify, /speckit-clarify)
├── plan.md                               # 本実装計画書 (/speckit-plan)
├── research.md                           # Phase 0 技術決定記録
├── data-model.md                         # Phase 1 エンティティ・制約・永続化設計
├── quickstart.md                         # Phase 1 検証手順・コマンドガイド
├── contracts/
│   └── member-management.ts              # Phase 1 インターフェース契約定義
├── checklists/
│   └── requirements.md                   # 仕様品質チェックリスト (20/20 PASS)
└── tasks.md                              # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root — S04 新規・更新ファイル)

```text
src/
├── domain/
│   ├── models/
│   │   ├── types.ts                                     # [更新] MemberMonthlyRateProps / OrderDetailProps 追加
│   │   ├── MemberErrors.ts                              # [新規] MEMBER_ERROR_CODES・MemberDomainError
│   │   ├── Member.ts                                    # [新規] Member 具象エンティティクラス
│   │   └── index.ts                                     # [更新] Member 関連再エクスポート追加
│   └── repositories/
│       ├── MemberRepository.ts                          # [更新] S03 互換維持しつつ完全 CRUD 契約へ拡張
│       ├── MemberMonthlyRateRepository.ts               # [新規] 参照専用
│       ├── OrderDetailRepository.ts                     # [新規] 参照専用
│       └── index.ts                                     # [更新]
├── application/
│   ├── usecases/
│   │   ├── MemberManagementUseCase.ts                   # [新規]
│   │   ├── MemberListQuery.ts                           # [新規]
│   │   └── index.ts                                     # [更新]
│   ├── services/
│   │   └── MemberManagementService.ts                   # [新規]
│   └── queries/
│       └── MemberListQueryService.ts                    # [新規]
├── infrastructure/
│   ├── persistence/
│   │   ├── storageKeys.ts                               # [更新] MEMBER_MONTHLY_RATES / ORDER_DETAILS キー追加
│   │   ├── InMemoryMemberRepository.ts                  # [更新] CRUD・単調増加採番・S03 互換拡張
│   │   ├── LocalStorageMemberRepository.ts              # [更新] CRUD・採番・StorageStatus・旧形式互換ロード拡張
│   │   ├── InMemoryMemberMonthlyRateRepository.ts       # [新規]
│   │   ├── LocalStorageMemberMonthlyRateRepository.ts   # [新規]
│   │   ├── InMemoryOrderDetailRepository.ts             # [新規]
│   │   ├── LocalStorageOrderDetailRepository.ts         # [新規]
│   │   └── RepositoryRegistry.ts                        # [更新] 参照リポジトリ登録・Seed/クリア/状態観測対応
│   └── ui/
│       ├── AppShell.tsx                                 # [更新] S04: 要員管理をナビゲーションへ追加
│       └── MemberForm.tsx                               # [新規] S04 要員管理画面
└── dev/
    ├── DevPortalApp.tsx                                 # [更新] S04 実画面・プレイグラウンド導線追加
    └── MemberManagementPlayground.tsx                   # [新規] 004-member-management プレイグラウンド

tests/
├── fixtures/
│   └── seedData.ts                                      # [更新] SEED_MEMBER_MONTHLY_RATES / SEED_ORDER_DETAILS 追加
├── unit/
│   └── domain/
│       └── Member.test.ts                               # [新規]
└── integration/
    ├── application/
    │   ├── MemberManagementService.test.ts              # [新規]
    │   └── MemberListQueryService.test.ts               # [新規]
    ├── infrastructure/
    │   └── LocalStorageMemberRepository.test.ts         # [新規]
    └── ui/
        ├── MemberForm.test.tsx                          # [新規]
        └── AppNavigation.test.tsx                       # [更新] S01 ⇔ S02 ⇔ S03 ⇔ S04 切替検証追加
```

**Structure Decision**: `.specify/memory/constitution.md`（v2.6.0）3.2 節および `S01`〜`S03` で確立した DDD 3層・`AppShell`・`src/dev/` 隔離構成をそのまま拡張し、S03 で先行作成した `MemberRepository` を後方互換性を保ちつつ完全 CRUD へ発展させる。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

憲法チェックゲート（G1〜G8）への違反・例外は存在しない。

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
