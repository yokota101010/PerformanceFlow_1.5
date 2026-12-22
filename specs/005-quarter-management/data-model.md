# Phase 1 データモデル設計: 四半期区分マスタ管理 (S05)

**Feature**: `005-quarter-management` (`S05` 四半期区分マスタ管理) | **Date**: 2026-12-22

本ドキュメントは、[domain-model.md](../../.specify/memory/domain-model.md)、[ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md)、および [spec.md](./spec.md) に基づく S05 のドメインエンティティ・検証ルール・永続化スキーマを定義する。

---

## 1. エンティティ定義と属性区分

### 1.1 主対象集約: `Quarter`（`四半期区分`）— C/R/U/D

| 英語プロパティ | 日本語物理名 | TypeScript型 | キー | 属性区分 | 定義域・制約 | 不変性 |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `quarterCode` | `四半期区分` | `QuarterCode` (`'1Q' \| '2Q' \| '3Q' \| '4Q'`) | PK | 独立 | 前後空白トリム後 `'1Q'`, `'2Q'`, `'3Q'`, `'4Q'` のみ有効。主キー重複不可（削除後再登録可） | 登録後不変 |
| `halfYearType` | `期区分` | `HalfYearType` (`'上期' \| '下期'`) | — | 独立 | 前後空白トリム後 `'上期'`, `'下期'` のみ有効。`1Q`/`2Q`＝`'上期'`、`3Q`/`4Q`＝`'下期'` の整合性制約あり | 更新可（整合範囲内） |
| `periodLabel` | `期間` | `string` | — | 独立 | 前後空白トリム後 1〜255 文字 | 更新可 |

- **論理従属属性**: なし
- **物理従属属性**: なし
- **参照専用集約 (R)**: なし（`crud-matrix.md` 準拠）

### 1.2 標準マスタ定数 (`DEFAULT_QUARTERS`)

| `quarterCode` | `halfYearType` | `periodLabel` |
| :--- | :--- | :--- |
| `1Q` | `上期` | `` `YYYY` 年4月 ～ `YYYY` 年6月 `` |
| `2Q` | `上期` | `` `YYYY` 年7月 ～ `YYYY` 年9月 `` |
| `3Q` | `下期` | `` `YYYY` 年10月 ～ `YYYY` 年12月 `` |
| `4Q` | `下期` | `` `YYYY+1` 年1月 ～ `YYYY+1` 年3月 `` |

---

## 2. ドメインバリデーション・エラー体系 (`QuarterErrors.ts`)

| エラーコード (`QUARTER_ERROR_CODES`) | 発生条件 | 検証責務の配置 |
| :--- | :--- | :--- |
| `INVALID_QUARTER_CODE` | トリム後 `quarterCode` が `'1Q' | '2Q' | '3Q' | '4Q'` 以外 | `Quarter.validateQuarterCode` |
| `INVALID_HALF_YEAR_TYPE` | トリム後 `halfYearType` が `'上期' | '下期'` 以外 | `Quarter.validateHalfYearType` |
| `HALF_YEAR_MISMATCH` | `1Q`/`2Q` に `'下期'`、または `3Q`/`4Q` に `'上期'` を指定 | `Quarter.validateHalfYearConsistency` |
| `INVALID_PERIOD_LABEL` | トリム後 `periodLabel` が 0 文字または 256 文字以上 | `Quarter.validateAndNormalizePeriodLabel` |
| `DUPLICATE_QUARTER_CODE` | 新規登録時に同一 `quarterCode` が既に存在 | `Quarter.validateNotDuplicate` |
| `QUARTER_NOT_FOUND` | 更新・削除対象の `quarterCode` が未登録 | `QuarterManagementService` |

---

## 3. 状態遷移・操作ルール

- **一覧取得・検索 (`list`)**: `QuarterRepository.findAll()` を `1Q` → `2Q` → `3Q` → `4Q` 順で取得し、`quarter.matchesKeyword(keyword)`（3項目部分一致・大小/全半角区別）で絞り込む（副作用なし）。
- **新規登録 (`register`)**:
  1. `Quarter.create({ quarterCode, halfYearType, periodLabel })` で全単項目・整合性制約を検証し不変インスタンスを生成。
  2. `QuarterRepository.findById(quarter.quarterCode)` で既存有無を確認し、`Quarter.validateNotDuplicate(quarter.quarterCode, existing)` で主キー重複を検証。
  3. `QuarterRepository.save(quarter)` で永続化。
- **更新 (`update`)**:
  1. 対象コードの形式を正規化（トリム）し `QuarterRepository.findById` で取得（不在なら `QUARTER_NOT_FOUND`）。
  2. `existing.withDetails(halfYearType, periodLabel)` で `quarterCode` 不変のまま整合性・文字数を検証して新インスタンス生成 → `QuarterRepository.save(updated)`。
- **削除 (`delete`)**:
  1. `QuarterRepository.findById` で取得（不在なら `QUARTER_NOT_FOUND`）。
  2. `QuarterRepository.delete(existing.quarterCode)` で削除（削除後の再登録可）。

---

## 4. 永続化スキーマ (LocalStorage)

### 4.1 `performanceflow:quarters`

```json
{
  "version": 1,
  "items": [
    { "quarterCode": "1Q", "halfYearType": "上期", "periodLabel": "`YYYY` 年4月 ～ `YYYY` 年6月" },
    { "quarterCode": "2Q", "halfYearType": "上期", "periodLabel": "`YYYY` 年7月 ～ `YYYY` 年9月" },
    { "quarterCode": "3Q", "halfYearType": "下期", "periodLabel": "`YYYY` 年10月 ～ `YYYY` 年12月" },
    { "quarterCode": "4Q", "halfYearType": "下期", "periodLabel": "`YYYY+1` 年1月 ～ `YYYY+1` 年3月" }
  ]
}
```

- **本番初回起動（キー未存在：`getItem === null`）**: `DEFAULT_QUARTERS` 4 件を自動ロードし即座に永続化する。
- **明示的全件削除後（`{ version: 1, items: [] }` 保存済み）**: 0 件のまま復元し、無断で再投入しない。
- **例外・破損時**: `JSON.parse` 失敗・スキーマ不正・ドメイン検証失敗・`localStorage` 例外時は安全にインメモリ保持へフォールバックし、`StorageStatus` へ警告メッセージを記録する（破損時は空状態へフォールバック）。
