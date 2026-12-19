# 機能仕様書: [FEATURE NAME]

**Feature Branch**: `[###-feature-name]` | **画面ID**: `[S##]` | **種別**: `[Command / Query]`

**Created**: [DATE] | **Status**: Draft

**Input**: ユーザー要求: "$ARGUMENTS"

<!--
  【執筆・自己検証ルール（constitution.md 準拠）】
  1. 本ドキュメントは原則すべて日本語で記述する。
  2. 記述前に必ず `.specify/memory/constitution.md`、`.specify/memory/domain-model.md`、
     `.specify/memory/ubiquitous-language.md`、`.specify/memory/crud-matrix.md` を読み込む。
  3. 正本（domain-model.md）上の制約条件・導出式・属性区分（独立／論理従属／物理従属）は
     「詳細はスキーマを参照」と省略せず、本仕様書の FR / AC へ完全継承（転記）する。
  4. GitHub Alerts（> [!IMPORTANT] 等）は1つの大項目につき最大2つまでとする。
  5. 出力前に Markdown リンク・Mermaid 構文（ラベル内の括弧はダブルクォーテーション囲み）・
     正本スキーマ／ユビキタス言語適合・プレースホルダー残存ゼロを自己検証する。
-->

---

## 1. 概要・スコープ（Overview & Scope）

- **対象画面 / 機能**: `[S##] [画面名]`（`.specify/memory/crud-matrix.md` 準拠）
- **操作種別**: `[Command（単一集約の C/R/U/D） / Query（読み取り専用・副作用なし）]`
- **主対象集約**: `[日本語集約名]`（`[EnglishClassName]`）
- **参照専用集約 (R)**: `[他集約名（FK参照・導出算出・制約検証用） / なし]`

---

## 2. ユビキタス言語辞書（Ubiquitous Language）

`.specify/memory/ubiquitous-language.md` から本機能で扱う用語を抜粋する（機能独自の別名作成は禁止）。

| 業務上の用語 | コード内の英語表記 | 型 / 単位・形式 | 説明 |
| :--- | :--- | :--- | :--- |
| `[用語1]` | `[EnglishSymbol1]` | `[string / number]` | `[説明]` |
| `[用語2]` | `[EnglishSymbol2]` | `[string / number]` | `[説明]` |

---

## 3. ユーザーシナリオ & 受入基準 (User Scenarios & Testing) *(mandatory)*

<!--
  各ユーザーストーリーは優先度（P1, P2, P3...）順に並べ、それぞれ独立して実装・テスト・検証可能な単位に分割する。
  受入基準は必ず Given-When-Then（BDD）形式で記述し、自動テストケースと1対1で対応させる。
-->

### User Story 1 - [簡潔なタイトル] (Priority: P1)

[ユーザー視点の業務フローを簡潔に記述]

**Why this priority**: [この優先度である理由・業務価値]

**Independent Test**: [このストーリー単体で検証できる具体的な確認手順と期待結果]

**Acceptance Scenarios**:

1. **Given** [前提となるシステム状態・Seed Data 状態],
   **When** [ユーザーまたは外部からの操作・トリガー],
   **Then** [期待されるドメイン状態の変化・画面表示・出力値]
2. **Given** [前提となるシステム状態・異常系条件],
   **When** [不正入力または制約違反となる操作],
   **Then** [期待されるエラーハンドリング・状態不変]

---

### User Story 2 - [簡潔なタイトル] (Priority: P2)

[ユーザー視点の業務フローを簡潔に記述]

**Why this priority**: [この優先度である理由・業務価値]

**Independent Test**: [このストーリー単体で検証できる具体的な確認手順]

**Acceptance Scenarios**:

1. **Given** [前提条件],
   **When** [操作],
   **Then** [期待結果]

---

### Edge Cases（境界値・異常系）

- [境界値条件1: 例 最小値/最大値・0件・境界日時・重複キー時の挙動]
- [異常系条件2: 例 参照先FK不在・削除時の子レコード存在・複数集約制約違反時の挙動]
- [永続化例外: 例 `LocalStorage` アクセス不可時の安全フォールバック挙動]

---

## 4. ライフサイクル・状態遷移 (Lifecycle & State Flow)

本機能におけるデータの状態遷移または処理ライフサイクルを Mermaid 図で可視化する。

```mermaid
stateDiagram-v2
  [*] --> 未登録
  未登録 --> 登録済 : 登録(検証通過)
  登録済 --> 登録済 : 更新(不変インスタンス再生成)
  登録済 --> [*] : 削除(参照整合チェック通過)
```

---

## 5. 要件定義 (Requirements) *(mandatory)*

### Functional Requirements（機能要件）

> [!IMPORTANT]
> `.specify/memory/domain-model.md` に定義された関連カラムの定義域・相関制約・導出式をすべて漏れなくここへ転記すること。

- **FR-001**: システムは `[具体的な機能要件]` を提供しなければならない（MUST）。
- **FR-002**: システムは `[定義域・単項目バリデーション制約]` を検証し、違反時は明示的エラーを返却しなければならない（MUST）。
- **FR-003**: システムは `[導出項目（論理従属／物理従属）の計算ルール]` をドメイン層にカプセル化して算出しなければならない（MUST）。
- **FR-004**: システムは `[複数集約にまたがる制約またはFK参照整合チェック]` を検証しなければならない（MUST）。

### Key Entities & Attribute Rules（対象エンティティと属性区分）

`.specify/memory/domain-model.md` および `.specify/memory/ubiquitous-language.md` に基づく対象データ定義：

- **`[EnglishClassName]`（`[日本語テーブル名]`）**:
  - **独立（永続化対象）**: `[field1]`, `[field2]`（制約・定義域を明記）
  - **論理従属（永続化しない・参照時算出）**: `[derivedField]`（導出式を明記 / 該当なしの場合は「なし」）
  - **物理従属（永続化対象・ドメイン層算出のみ）**: `[physicalDerivedField]`（更新タイミング・導出式を明記 / 該当なしの場合は「なし」）

---

## 6. 成功基準 (Success Criteria) *(mandatory)*

### Measurable Outcomes

- **SC-001**: [計測可能な指標（例: 定義された全受入シナリオおよび境界値テストが自動テストで100%パスすること）]
- **SC-002**: [業務上の検証指標（例: 正本 Seed Data を用いた算出結果が `domain-model.md` の期待値と1円単位・小数第2位まで完全一致すること）]
- **SC-003**: [品質指標（例: 対象ドメイン層・ユースケース層のテストカバレッジが90%以上であること）]

---

## 7. 前提条件・スコープ外 (Assumptions & Out of Scope)

- **前提条件**: [Seed Data の初期ロード、対象マスタの存在前提など]
- **スコープ外**: [別集約の同時編集、複数画面を跨ぐE2E検証など]
