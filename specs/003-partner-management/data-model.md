# データモデル設計 (Data Model): 発注先管理 (S03)

**Feature**: `003-partner-management` | **Date**: 2026-12-21
**正本参照**: [domain-model.md](../../.specify/memory/domain-model.md) / [ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md) / [crud-matrix.md](../../.specify/memory/crud-matrix.md)

---

## 1. 対象エンティティ定義

### 1.1 `Partner`（`発注先`）— 主対象集約ルート（C / R / U / D）

| フィールド名 | 日本語名 | TypeScript 型 | PK / UQ | 属性区分 | 制約・定義域（正本継承） |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Partner.partnerId` | `発注先ID` | `string` | PK | 独立 | ・形式: `/^BP(?!000)\d{3}$/`（`BP001`〜`BP999` の3桁ゼロ埋め自然数、`BP000` 不可）<br>・生成後は不変（変更禁止）<br>・新規登録時はリポジトリの `nextIdentity()` による単調増加自動採番（削除済み番号は再利用しない） |
| `Partner.partnerName` | `発注先名` | `string` | UQ1 | 独立 | ・前後空白（半角・全角スペース等）トリミング後に評価・保持<br>・長さ: 1文字以上 255文字以下（空文字・空白のみ・256文字以上は不可）<br>・一意制約（UQ1）: トリミング後の完全一致（英字の大小・全半角を区別）で他 `Partner` と重複不可（更新時は自身を除外） |

- **論理従属属性**: なし
- **物理従属属性**: なし
- **不変性**: 全プロパティ `readonly`。名称変更時は新しい `Partner` インスタンスを返す `withPartnerName(newName: string): Partner` を提供する。

### 1.2 `Member`（`要員`）— 参照専用集約（R(検証) のみ）

`S03` では削除時の参照整合性検証（FK `要員.所属会社ID` → `Partner.partnerId` の存在確認）にのみ使用する。`S03` からの書き込みは一切禁止する。

| フィールド名 | 日本語名 | TypeScript 型 | PK / FK | 属性区分 | `S03` における利用目的 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Member.memberId` | `要員ID` | `string` | PK | 独立 | Seed Data 整合保持用（`MEM001`〜`MEM005`） |
| `Member.partnerId` | `所属会社ID` | `string` | FK (`Partner.partnerId`) | 独立 | 削除対象発注先に紐づく要員が1件以上存在するかの判定 |
| `Member.memberName` | `氏名` | `string` | — | 独立 | Seed Data 整合保持用 |

### 1.3 `Order`（`発注`）— 参照専用集約（R(検証) のみ）

`S03` では削除時の参照整合性検証（FK `発注.発注先ID` → `Partner.partnerId` の存在確認）にのみ使用する。`S03` からの書き込みは一切禁止する。

| フィールド名 | 日本語名 | TypeScript 型 | PK / FK | 属性区分 | `S03` における利用目的 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Order.orderId` | `注文ID` | `string` | PK | 独立 | Seed Data 整合保持用（`ORD001`〜`ORD008`） |
| `Order.contractId` | `契約ID` | `string` | FK / UQ1 | 独立 | Seed Data 整合保持用 |
| `Order.partnerId` | `発注先ID` | `string` | FK (`Partner.partnerId`) / UQ1 | 独立 | 削除対象発注先に紐づく発注が1件以上存在するかの判定 |
| `Order.yearMonth` | `年月` | `string` | FK / UQ1 | 独立 | Seed Data 整合保持用（`YYYY-MM-01`） |

> [!NOTE]
> `合計工数`（`totalManMonths`）および `合計発注額`（`totalOrderAmount`）は論理従属属性のため、永続化レコードおよび Seed Data 初期投入用オブジェクトには含めない（憲法 5.2 節準拠）。

---

## 2. ドメイン層ビジネスルール・検証メソッド設計

| メソッド / ルール | 責務・検証内容 | 違反時の例外 / エラーコード |
| :--- | :--- | :--- |
| `Partner.create(props)` / `constructor` | `Partner.partnerId` 形式検証（`/^BP(?!000)\d{3}$/`）および `Partner.partnerName` トリミング＋文字数検証（1〜255文字）を強制実行 | `INVALID_PARTNER_ID` / `INVALID_PARTNER_NAME` |
| `partner.withPartnerName(newName)` | `partnerId` を不変のまま維持し、新しい `partnerName` を検証した新インスタンスを返却 | `INVALID_PARTNER_NAME` |
| `Partner.validateUniqueName(candidateName, existingPartners, excludePartnerId?)` | トリミング後の完全一致（大小・全半角区別）で他 `Partner`（`excludePartnerId` 除外）との重複を検証 | `DUPLICATE_PARTNER_NAME` |
| `Partner.validateDeletable(refs, partnerId)` | `refs.hasMembers` または `refs.hasOrders` が `true` の場合に削除を拒否し、該当する参照先名称（`要員`・`発注`）をすべて明示したメッセージで例外送出 | `PARTNER_HAS_RELATED_RECORDS` |
| `Partner.formatPartnerId(sequence)` / `parseSequence(partnerId)` | 単調増加連番（1〜999）と `BPnnn` 形式の相互変換、999 超過時は採番上限エラー | `INVALID_PARTNER_ID` / `PARTNER_ID_EXHAUSTED` |
| `partner.matchesKeyword(keyword)` | 前後空白トリミング後のキーワードが空なら `true`、それ以外は `partnerId` または `partnerName` の文字列部分一致（大小・全半角区別）を判定 | —（純粋判定メソッド） |

---

## 3. 永続化ストレージスキーマ（LocalStorage）

- **キー名（`storageKeys.ts` 定数管理）**:
  - 発注先: `performanceflow:partners`
  - 要員（参照専用）: `performanceflow:members`
  - 発注（参照専用）: `performanceflow:orders`
- **保存 JSON 構造（`performanceflow:partners`）**:
  ```json
  {
    "version": 1,
    "lastSequence": 0,
    "items": []
  }
  ```
- **ライフサイクル規則**:
  1. 本番初回起動（キー未存在）は `lastSequence: 0, items: []`（0件）で初期化。
  2. 新規採番（`nextIdentity()`）は `lastSequence + 1` から `BP001`〜`BP999` を生成し、999 超過時は `PARTNER_ID_EXHAUSTED` を送出。
  3. 削除（`delete(partnerId)`）時は `lastSequence` を減算しない（単調増加維持）。
  4. シードデータ投入時は投入済みIDの最大番号（`BP002` なら `2`）以上に `lastSequence` を同期。
  5. `localStorage` アクセス例外・破損 JSON・不正スキーマ検出時はクラッシュさせずインメモリへ安全フォールバックし、警告状態を保持・UI 通知可能とする。

---

## 4. 正本シードデータ（テスト & Dev Portal 共通フィクスチャ）

[domain-model.md](../../.specify/memory/domain-model.md) の独立属性のみを `tests/fixtures/seedData.ts` へ追加する。

### `Partner` Seed Data

| `partnerId` | `partnerName` |
| :--- | :--- |
| `BP001` | `Ａソフトウェア` |
| `BP002` | `Ｂエンジニアリング` |

### `Member` Seed Data（参照整合性テスト用・独立属性のみ）

| `memberId` | `partnerId` | `memberName` |
| :--- | :--- | :--- |
| `MEM001` | `BP001` | `坂本龍馬` |
| `MEM002` | `BP001` | `高杉晋作` |
| `MEM003` | `BP002` | `西郷隆盛` |
| `MEM004` | `BP001` | `武市半平太` |
| `MEM005` | `BP001` | `岡田以蔵` |

### `Order` Seed Data（参照整合性テスト用・独立属性のみ）

| `orderId` | `contractId` | `partnerId` | `yearMonth` |
| :--- | :--- | :--- | :--- |
| `ORD001` | `CN001` | `BP001` | `2026-08-01` |
| `ORD002` | `CN001` | `BP001` | `2026-09-01` |
| `ORD003` | `CN002` | `BP001` | `2026-10-01` |
| `ORD004` | `CN002` | `BP001` | `2026-11-01` |
| `ORD005` | `CN003` | `BP002` | `2026-10-01` |
| `ORD006` | `CN003` | `BP002` | `2026-11-01` |
| `ORD007` | `CN003` | `BP002` | `2026-12-01` |
| `ORD008` | `CN003` | `BP002` | `2027-01-01` |
