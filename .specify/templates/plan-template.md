# 実装計画書 (Implementation Plan): [FEATURE]

**Branch**: `[###-feature-name]` | **画面ID**: `[S##]` | **Date**: [DATE] | **Spec**: [spec.md](./spec.md)

**Note**: 本ドキュメントは `/speckit-plan` コマンドによって作成・更新される。記述は原則すべて日本語で行うこと。

---

## 1. 概要 (Summary)

[spec.md から抽出した主要要件と、DDD 3層アーキテクチャに基づく技術アプローチの要約]

---

## 2. 技術コンテキスト (Technical Context)

<!--
  本プロジェクトの標準スタック（constitution.md v2.6.0 準拠）をベースに、
  本機能固有の追加依存・制約・未確定事項（NEEDS CLARIFICATION）があれば追記する。
-->

- **Language/Version**: TypeScript (strict モード、`any`・`@ts-ignore` 禁止)
- **Primary Dependencies**: React, Vite, `vite-plugin-singlefile`
- **Routing**: `HashRouter` または React State による画面切替（`BrowserRouter` 禁止）
- **Storage**: ブラウザ `LocalStorage`（本番用リポジトリ）＋ インメモリ（テスト用リポジトリ）、`RepositoryRegistry` 経由で切替。`LocalStorage` 例外時は安全なフォールバックを実施
- **Testing**: Vitest, React Testing Library（自動テスト必須、正本 Seed Data フィクスチャ活用、ビジネスロジックのカバレッジ目安90%以上）
- **Target Platform**: モダン Web ブラウザ（完全スタンドアローン静的SPA、`file://` 直接起動サポート、`base: './'`）
- **Project Type**: ブラウザ完結型 SPA（DDD 3層構成 + `src/dev/` 開発ポータル隔離）
- **Performance Goals**: 画面操作・オンデマンド集計が体感遅延なく（目安 < 100ms）完了すること
- **Constraints**: 単一トランザクション・単一集約原則、属性区分（独立／論理従属／物理従属）の厳格遵守、`import.meta.env.DEV` による開発コードの本番ビルド除外
- **Scale/Scope**: `[対象画面・集約・想定レコード規模]`

---

## 3. 憲法チェックゲート (Constitution Check)

*GATE: Phase 0 リサーチ開始前に通過必須。Phase 1 設計完了後に再検証すること。*

| # | 憲法ゲート項目（`constitution.md` 準拠） | 判定 | 確認内容・根拠 |
| :---: | :--- | :---: | :--- |
| G1 | **3層依存ルール**: `Infra → App → Domain` の一方向依存。ドメイン層は外部ライブラリ非依存 | `[PASS/FAIL]` | `[確認内容]` |
| G2 | **単一集約原則 & Query副作用ゼロ**: Command の書き込みは1集約のみ。Query は読み取り専用 | `[PASS/FAIL]` | `[確認内容]` |
| G3 | **属性区分ルール**: 独立＝永続化、論理従属＝非永続化（都度算出）、物理従属＝永続化＋規定タイミングのみ算出 | `[PASS/FAIL]` | `[確認内容]` |
| G4 | **正本3ファイル準拠**: `domain-model.md`・`ubiquitous-language.md`・`crud-matrix.md` と完全一致 | `[PASS/FAIL]` | `[確認内容]` |
| G5 | **コード品質・規約**: `RepositoryRegistry` 経由（直接 `new` 禁止）、`readonly` 不変性、`any` 禁止、バレル `index.ts` | `[PASS/FAIL]` | `[確認内容]` |
| G6 | **テスト基準**: 正本 Seed Data 使用（論理従属はアサーション検証）、境界値・異常系網羅、カバレッジ90%目安 | `[PASS/FAIL]` | `[確認内容]` |
| G7 | **開発環境隔離**: Dev Portal / プレイグラウンドを `src/dev/` に配置し `import.meta.env.DEV` で本番除外 | `[PASS/FAIL]` | `[確認内容]` |
| G8 | **`file://` 配信整合**: `vite-plugin-singlefile`、`BrowserRouter` 不使用、`LocalStorage` 例外フォールバック | `[PASS/FAIL]` | `[確認内容]` |

---

## 4. アーキテクチャ & 処理フロー (Architecture & Sequence)

本機能のレイヤー間連携（UI → UseCase/Query → Service/QueryService → Domain → Repository）を Mermaid シーケンス図で可視化する。

```mermaid
sequenceDiagram
  actor User as ユーザー
  participant UI as UIコンポーネント (Form/View)
  participant App as Service / QueryService
  participant Domain as Entity / DomainService
  participant Repo as Repository (Registry経由)

  User->>UI: 操作トリガー
  UI->>App: Command / Query 実行
  App->>Repo: 対象・参照データの取得
  App->>Domain: 生成・検証・導出ロジック実行
  Domain-->>App: 結果（不変インスタンス / 算出値）
  App->>Repo: 保存（Command時のみ・単一集約）
  App-->>UI: 実行結果返却
```

<details>
<summary>主要なインターフェース・型契約の設計メモ（クリックで開く）</summary>

```typescript
// 必要に応じて主要な Command / UseCase / Query インターフェース概要を記載
// （正式な詳細契約は contracts/ および data-model.md に配置）
```

</details>

---

## 5. プロジェクト構造 (Project Structure)

### Documentation (this feature)

```text
specs/[###-feature-name]/
├── spec.md              # 機能仕様書 (/speckit-specify)
├── plan.md              # 本実装計画書 (/speckit-plan)
├── research.md          # Phase 0 調査・技術決定記録
├── data-model.md        # Phase 1 エンティティ・属性区分・制約・状態遷移設計
├── quickstart.md        # Phase 1 検証手順・コマンドガイド
├── contracts/           # Phase 1 UseCase / Query / Command インターフェース契約
└── tasks.md             # Phase 2 実装タスク一覧 (/speckit-tasks)
```

### Source Code (repository root)

<!--
  本機能で新規作成・更新する具体的なファイルパスを展開して記載すること。
-->

```text
src/
├── domain/
│   ├── models/
│   │   ├── types.ts                  # 純粋なデータ契約インターフェース（読取専用・Projection含む）
│   │   ├── [EntityName].ts           # 具象エンティティクラス（readonly・検証・導出カプセル化）
│   │   └── index.ts                  # バレルファイル
│   ├── value-objects/
│   │   ├── types.ts
│   │   └── index.ts
│   ├── repositories/
│   │   └── [EntityName]Repository.ts # ドメイン層リポジトリインターフェース
│   └── services/
│       └── [Name]DomainService.ts    # 複数集約を跨ぐ検証・導出ドメインサービス（必要時）
├── application/
│   ├── usecases/                     # *UseCase / *Query 抽象インターフェース・*Command DTO
│   ├── services/                     # *Service 具象実装（Command系）
│   └── queries/                      # *QueryService 具象実装（Query系・副作用なし）
├── infrastructure/
│   ├── persistence/
│   │   ├── RepositoryRegistry.ts     # リポジトリ具象の唯一の生成・切替口（直接 new 禁止）
│   │   ├── InMemory[EntityName]Repository.ts
│   │   └── LocalStorage[EntityName]Repository.ts
│   └── ui/
│       └── [EntityName]Form.tsx      # 変更系は *Form、参照系は *View
└── dev/                              # 開発ポータル・プレイグラウンド（import.meta.env.DEV で本番隔離）

tests/
├── fixtures/
│   └── seedData.ts                   # domain-model.md の Seed Data 共通フィクスチャ
├── unit/
│   └── domain/                       # ドメインモデル・ドメインサービス単体テスト
└── integration/
    ├── application/                  # UseCase / QueryService 結合テスト（Seed Data 基準）
    └── ui/                           # UIコンポーネント表示・単一操作テスト
```

**Structure Decision**: `.specify/memory/constitution.md` 3.2 節の DDD 3層構造および `src/dev/` 隔離構成を採用する。

---

## 6. 複雑性・例外トラッキング (Complexity Tracking)

> **憲法チェックゲートに違反・例外がある場合のみ記入すること（違反がなければ「該当なし」と記載）**

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| 該当なし | — | — |
