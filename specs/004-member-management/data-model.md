# Phase 1 データモデル設計: 要員管理 (S04)

**Feature**: `004-member-management` (`S04` 要員管理) | **Date**: 2026-12-22

本ドキュメントは、[domain-model.md](../../.specify/memory/domain-model.md)、[ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md)、および [spec.md](./spec.md) に基づく S04 のドメインエンティティ・検証ルール・永続化スキーマを定義する。

---

## 1. エンティティ定義と属性区分

### 1.1 主対象集約: `Member`（`要員`）— C/R/U/D

| 英語プロパティ | 日本語物理名 | TypeScript型 | キー | 属性区分 | 定義域・制約 | 不変性 |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `memberId` | `要員ID` | `string` | PK | 独立 | `MEMnnn`（`MEM001`〜`MEM999`、`MEM000` 不可）。単調増加自動採番 | 登録後不変 |
| `partnerId` | `所属会社ID` | `string` | FK (`Partner.partnerId`) | 独立 | `BPnnn`（`BP001`〜`BP999`、`BP000` 不可）。登録時に `Partner` 存在必須 | 登録後不変（Option C） |
| `memberName` | `氏名` | `string` | — | 独立 | 前後空白トリム後 1〜255 文字。UQ なし（同姓同名許容） | 更新可 |

- **論理従属属性**: なし
- **物理従属属性**: なし

### 1.2 参照専用エンティティ (R)

#### `Partner`（`発注先`）— R（既存利用）
- `partnerId`（`string`）、`partnerName`（`string`）を参照し、新規登録時の FK 存在検証・選択肢提供・一覧への発注先名結合・検索照合に使用する。

#### `MemberMonthlyRate`（`要員別月単価`）— R(検証)（S04 で参照専用新設）
- 独立属性のみ定義（論理従属 `終了年月日` は含めない）：
  - `memberId`: `string`（PK, FK: `要員.要員ID`）
  - `startMonth`: `string`（PK, `YYYY-MM-01` 形式）
  - `monthlyRate`: `number`（円 / 人月）
- S04 では `memberId` 一致レコードの有無確認（削除整合チェック）のみに使用する。

#### `OrderDetail`（`注文明細`）— R(検証)（S04 で参照専用新設）
- 独立属性のみ定義（論理従属 `発注単価`・`年月`・`発注先ID`・`発注額` は含めない）：
  - `orderId`: `string`（PK, FK: `発注.注文ID`）
  - `memberId`: `string`（PK, FK: `要員.要員ID`）
  - `orderManMonths`: `number`（人月、0〜1・小数1桁）
- S04 では `memberId` 一致レコードの有無確認（削除整合チェック）のみに使用する。

---

## 2. ドメインバリデーション・エラー体系 (`MemberErrors.ts`)

| エラーコード (`MEMBER_ERROR_CODES`) | 発生条件 | 検証責務の配置 |
| :--- | :--- | :--- |
| `INVALID_MEMBER_ID` | `memberId` が `/^MEM(?!000)\d{3}$/` に違反 | `Member.create` |
| `INVALID_PARTNER_ID` | `partnerId` が `/^BP(?!000)\d{3}$/` に違反 | `Member.create` |
| `INVALID_MEMBER_NAME` | トリム後 `memberName` が 0 文字または 256 文字以上 | `Member.create` / `withMemberName` |
| `PARTNER_NOT_FOUND` | 新規登録時に指定 `partnerId` の `Partner` が存在しない | `Member.validatePartnerExists` |
| `MEMBER_NOT_FOUND` | 更新・削除対象の `memberId` が存在しない | `MemberManagementService` |
| `MEMBER_HAS_RELATED_RECORDS` | 削除時に `要員別月単価` または `注文明細` が 1 件以上存在（該当参照先をすべて明示） | `Member.validateDeletable` |
| `MEMBER_ID_EXHAUSTED` | 単調増加カウンタが `999` を超過し `MEMnnn` を採番不可 | `MemberRepository.nextIdentity` |

---

## 3. 状態遷移・操作ルール

- **新規登録 (`register`)**:
  1. `partnerId` 形式チェックおよび `PartnerRepository.findById(partnerId)` 取得 → `Member.validatePartnerExists(partnerId, partner)` で FK 存在検証。
  2. 先行して `memberName` 検証を通過できる状態を確認（不正入力で連番を無駄消費しないため、採番前に `Member.validatePartnerId` / `Member.validateName` を検証する）。
  3. `MemberRepository.nextIdentity()` で単調増加 ID 採番（`MEM001`〜`MEM999`）。
  4. `Member.create({ memberId, partnerId, memberName })` で不変インスタンス生成 → `MemberRepository.save(member)`。
- **更新 (`update`)**:
  1. `MemberRepository.findById(memberId)` で対象取得（不在なら `MEMBER_NOT_FOUND`）。
  2. `existing.withMemberName(memberName)` で `memberId`・`partnerId` を不変のまま新インスタンス生成 → `MemberRepository.save(updated)`。
- **削除 (`delete`)**:
  1. `MemberRepository.findById(memberId)` で対象取得（不在なら `MEMBER_NOT_FOUND`）。
  2. `MemberMonthlyRateRepository.existsByMemberId(memberId)` と `OrderDetailRepository.existsByMemberId(memberId)` を並列取得。
  3. `Member.validateDeletable(memberId, { hasMonthlyRates, hasOrderDetails })` で検証（該当参照先をすべて明示）。
  4. 通過時のみ `MemberRepository.delete(memberId)`（採番カウンタは減算しない）。

---

## 4. 永続化スキーマ (LocalStorage)

### 4.1 `performanceflow:members`（S03 スキーマからの後方互換拡張）

```json
{
  "version": 1,
  "lastSequence": 5,
  "items": [
    { "memberId": "MEM001", "partnerId": "BP001", "memberName": "坂本龍馬" }
  ]
}
```

- **本番初回起動（キー未存在）**: `items = []`, `lastSequence = 0`（0 件開始）。
- **後方互換ロード**: `version === 1` かつ `Array.isArray(items)` で `lastSequence` が未定義（S03 時代保存形式）の場合、有効な `items` から最大番号を算出して `lastSequence` を自動補完する。
- **例外・破損時**: `JSON.parse` 失敗・スキーマ不正・`localStorage` アクセス例外時はインメモリ保持へ安全にフォールバックし、`StorageStatus` へ警告メッセージを記録する。

### 4.2 参照専用キー（S04 で追加）

- `performanceflow:member-monthly-rates`: `{ "version": 1, "items": MemberMonthlyRateProps[] }`
- `performanceflow:order-details`: `{ "version": 1, "items": OrderDetailProps[] }`

---

## 5. 正本 Seed Data マッピング（`tests/fixtures/seedData.ts`）

- **`SEED_PARTNERS`**（既存 2 件）: `BP001: Ａソフトウェア`, `BP002: Ｂエンジニアリング`
- **`SEED_MEMBERS`**（既存 5 件・`lastSequence = 5`）:
  - `MEM001` (`BP001`, `坂本龍馬`), `MEM002` (`BP001`, `高杉晋作`), `MEM003` (`BP002`, `西郷隆盛`), `MEM004` (`BP001`, `武市半平太`), `MEM005` (`BP001`, `岡田以蔵`)
- **`SEED_MEMBER_MONTHLY_RATES`**（新規追加 10 件・独立属性のみ）:
  - `MEM001`〜`MEM005` 各2件（`2026-04-01`: `1000000`, `2026-10-01`: `1050000`）
- **`SEED_ORDER_DETAILS`**（新規追加 20 件・独立属性のみ）:
  - `ORD001` (`MEM001`: 1.0, `MEM002`: 1.0, `MEM004`: 0.5, `MEM005`: 0.5)
  - `ORD002` (`MEM001`: 1.0, `MEM002`: 1.0, `MEM004`: 1.0, `MEM005`: 1.0)
  - `ORD003` (`MEM001`: 1.0, `MEM002`: 1.0, `MEM004`: 1.0, `MEM005`: 1.0)
  - `ORD004` (`MEM001`: 1.0, `MEM002`: 1.0, `MEM004`: 0.5, `MEM005`: 0.5)
  - `ORD005`〜`ORD008` (`MEM003`: 各 0.5)
