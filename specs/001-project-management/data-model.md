# データモデル設計 (Data Model): プロジェクト管理 (S01)

**Feature**: `001-project-management` | **Date**: 2026-12-20
**正本参照**: [domain-model.md](../../.specify/memory/domain-model.md) / [ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md) / [crud-matrix.md](../../.specify/memory/crud-matrix.md)

---

## 1. 対象エンティティ定義

### 1.1 `Project`（`プロジェクト`）— 主対象集約ルート（C / R / U / D）

| フィールド名 | 日本語名 | TypeScript 型 | PK / UQ | 属性区分 | 制約・定義域（正本＋Clarifications 継承） |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Project.projectId` | `プロジェクトID` | `string` | PK | 独立 | ・形式: `/^PJ(?!000)\d{3}$/`（`PJ001`〜`PJ999` の3桁ゼロ埋め自然数、`PJ000` 不可）<br>・生成後は不変（変更禁止）<br>・新規登録時はリポジトリの `nextIdentity()` による単調増加自動採番（削除済み番号は再利用しない） |
| `Project.projectName` | `プロジェクト名` | `string` | UQ1 | 独立 | ・前後空白（半角・全角スペース等）トリミング後に評価・保持<br>・長さ: 1文字以上 255文字以下（空文字・空白のみ・256文字以上は不可）<br>・一意制約（UQ1）: トリミング後の完全一致（英字の大小・全半角を区別）で他 `Project` と重複不可（更新時は自身を除外） |

- **論理従属属性**: なし
- **物理従属属性**: なし
- **不変性**: 全プロパティ `readonly`。名称変更時は新しい `Project` インスタンスを返すイミュータブルメソッド `withProjectName(newName: string): Project` を提供する。

### 1.2 `Matter`（`案件`）— 参照専用集約（R(検証) のみ）

`S01` では削除時の参照整合性検証（FK `案件.プロジェクトID` の存在確認）にのみ使用する。`S01` からの書き込みは一切禁止する。

| フィールド名 | 日本語名 | TypeScript 型 | PK / FK | 属性区分 | `S01` における利用目的 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Matter.projectId` | `プロジェクトID` | `string` | PK / FK (`Project.projectId`) | 独立 | 削除対象プロジェクトに紐づく案件が1件以上存在するかの判定 |
| `Matter.matterId` | `案件ID` | `string` | PK | 独立 | Seed Data の最小参照表現（`AK001`, `AK002`） |
| `Matter.matterName` | `案件名` | `string` | — | 独立 | Seed Data 整合保持用 |
| `Matter.startDate` | `開始日` | `string` | — | 独立 | Seed Data 整合保持用（`YYYY-MM-DD`） |
| `Matter.endDate` | `終了日` | `string` | — | 独立 | Seed Data 整合保持用（`YYYY-MM-DD`） |

---

## 2. ドメイン層ビジネスルール・検証メソッド設計

憲法 2.1・2.2 節に従い、単項目検証・一意検証・複数集約にまたがる削除可否検証はすべて `Project` ドメインクラス内部へカプセル化する。

| メソッド / ルール | 責務・検証内容 | 違反時の例外 / エラーコード |
| :--- | :--- | :--- |
| `Project.create(props)` / `constructor` | `Project.projectId` 形式検証（`/^PJ(?!000)\d{3}$/`）および `Project.projectName` トリミング＋文字数検証（1〜255文字）を強制実行 | `INVALID_PROJECT_ID` / `INVALID_PROJECT_NAME` |
| `project.withProjectName(newName)` | `projectId` を不変のまま維持し、新しい `projectName` を検証した新インスタンスを返却 | `INVALID_PROJECT_NAME` |
| `Project.validateUniqueName(candidateName, existingProjects, excludeProjectId?)` | トリミング後の完全一致で `existingProjects`（`excludeProjectId` を除く）との重複を検証 | `DUPLICATE_PROJECT_NAME` |
| `Project.validateDeletable(hasRelatedMatters)` | `hasRelatedMatters === true`（配下 `Matter` が1件以上存在）の場合に削除を拒否 | `PROJECT_HAS_RELATED_MATTERS` |
| `Project.matchesKeyword(keyword)` | 前後空白トリミング後のキーワードが空なら `true`、それ以外は `projectId` または `projectName` の部分一致（大文字・小文字区別は文字列 `includes`、ID・名称いずれも対象）を判定 | —（純粋判定メソッド） |

> [!NOTE]
> 検索キーワードの照合について：一意判定（UQ1）は完全一致（大小・全半角区別）であり、検索欄の部分一致フィルタ（FR-001）も前後空白トリミング後の `includes` により `projectId` または `projectName` に含まれるレコードをプロジェクトID昇順で返却する。

---

## 3. 永続化ストレージスキーマ（LocalStorage）

本番用リポジトリ（`LocalStorageProjectRepository`）は、レコード配列と単調増加採番カウンタを単一キーでアトミックに永続化する。

- **キー名（定数管理）**:
  - プロジェクト: `performanceflow:projects`
  - 案件（参照専用）: `performanceflow:matters`
- **保存 JSON 構造（`performanceflow:projects`）**:
  ```json
  {
    "version": 1,
    "lastSequence": 0,
    "items": []
  }
  ```
- **ライフサイクル規則**:
  1. **本番初回起動（キー未存在）**: `lastSequence: 0, items: []`（0件）で初期化。
  2. **新規採番（`nextIdentity()`）**: `lastSequence + 1` が `999` を超える場合は `PROJECT_ID_EXHAUSTED` エラーを送出。有効な場合は `PJ` + 3桁ゼロ埋め文字列（例: `PJ001`）を返却し、保存時に `lastSequence` を更新する（既存レコードの最大番号よりも常に大きい値とする）。
  3. **削除（`delete(projectId)`）**: `items` から対象を除去するが、`lastSequence` は減算しない（削除済み番号の再利用を防止）。
  4. **シードデータ投入（テスト / Dev Portal）**: 正本シードレコードを投入し、`lastSequence` を投入済みIDの最大番号（`PJ001` の場合は `1`）以上へ同期する。
  5. **ストレージ例外およびデータ破損フォールバック**: `localStorage.getItem` / `setItem` / `removeItem` が例外を送出した場合、または保存済み文字列が破損した JSON（`JSON.parse` 例外）や不正スキーマであった場合は、クラッシュさせずリポジトリ内部のインメモリ状態（破損時は空状態）へ安全にフォールバックして処理を継続し、ストレージ障害警告フラグ（およびメッセージ）を保持・通知可能にする。

---

## 4. 正本シードデータ（テスト & Dev Portal 共通フィクスチャ）

[domain-model.md](../../.specify/memory/domain-model.md) の Seed Data をそのまま共通フィクスチャ（`tests/fixtures/seedData.ts` および Dev Portal シード投入用）として使用する。

### `Project` Seed Data（すべて独立属性 → 初期投入対象）

| `projectId` | `projectName` |
| :--- | :--- |
| `PJ001` | `次世代基幹システム刷新プロジェクト` |

### `Matter` Seed Data（参照整合性テスト用・すべて独立属性）

| `projectId` | `matterId` | `matterName` | `startDate` | `endDate` |
| :--- | :--- | :--- | :--- | :--- |
| `PJ001` | `AK001` | `クラウド基盤構築・データ移行` | `2026-08-15` | `2026-11-15` |
| `PJ001` | `AK002` | `会計連携モジュール開発` | `2026-10-13` | `2027-01-31` |

---

## 5. 状態遷移

```mermaid
stateDiagram-v2
  [*] --> 未登録
  未登録 --> 登録済_案件なし : register_単調増加採番および一意検証通過
  登録済_案件なし --> 登録済_案件なし : update_名称更新および一意検証通過
  登録済_案件なし --> [*] : delete_関連案件0件
  登録済_案件なし --> 登録済_案件あり : 案件登録_S08またはSeed投入
  登録済_案件あり --> 登録済_案件あり : update_名称更新および一意検証通過
  登録済_案件あり --> 登録済_案件あり : delete拒否_PROJECT_HAS_RELATED_MATTERS
```
