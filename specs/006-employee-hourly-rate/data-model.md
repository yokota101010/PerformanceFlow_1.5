# Phase 1 データモデル設計: 社員時間単価管理 (S06)

**Feature**: `006-employee-hourly-rate` (`S06` 社員時間単価管理) | **Date**: 2026-12-23

本ドキュメントは、[domain-model.md](../../.specify/memory/domain-model.md)、[ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md)、[crud-matrix.md](../../.specify/memory/crud-matrix.md)、および [spec.md](./spec.md) に基づく S06 のドメインエンティティ・論理従属導出ルール・検証ルール・永続化スキーマを定義する。

---

## 1. エンティティ定義と属性区分

### 1.1 主対象集約: `EmployeeHourlyRate`（`社員時間単価`）— C/R/U/D

| 英語プロパティ | 日本語物理名 | TypeScript型 | キー | 属性区分 | 定義域・制約 | 不変性 |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `employeeId` | `社員ID` | `string` | PK, FK (`Employee.employeeId`) | 独立 | `EMP001`〜`EMP999`。新規登録時に `Employee` 存在必須 | 登録後不変 |
| `startMonth` | `開始年月` | `string` | PK | 独立 | 実在年月の月初日 `YYYY-MM-01`（`0001`〜`9999`年、`01`〜`12`月、`01`日固定）。`(employeeId, startMonth)` 重複不可 | 登録後不変 |
| `hourlyRate` | `単価` | `number` | — | 独立 | 1 以上の安全な整数（円 / 時間。0・負数・小数不可） | 更新可 |
| `effectiveEndDate` | `終了年月日` | `string` | — | **論理従属** | **非永続化**。同一 `employeeId` グループ内 `startMonth` 昇順で次行ありなら次行 `startMonth` の前日（`YYYY-MM-DD`）、最終行は `9999-12-31` を都度算出 | 導出（編集不可） |

- **物理従属属性**: なし

### 1.2 参照専用エンティティ (R)

- **`Employee`（`社員`）— R（既存利用）**: 新規登録時の選択肢・一覧への `employeeName` 結合・FK 存在検証に使用。
- **`MonthlyEmployeeWorkHours`（`月別案件社員工数`）— R(検証)（既存利用）**: 削除時に同一 `employeeId` の工数実績 `yearMonth` が削除対象履歴の有効期間（`startMonth ≦ yearMonth ≦ effectiveEndDate`）に含まれるかを検証。

---

## 2. ドメインバリデーション・エラー体系 (`EmployeeHourlyRateErrors.ts`)

| エラーコード (`EMPLOYEE_HOURLY_RATE_ERROR_CODES`) | 発生条件 | 検証責務の配置 |
| :--- | :--- | :--- |
| `INVALID_EMPLOYEE_ID` | `employeeId` が `/^EMP(?!000)\d{3}$/` に違反 | `EmployeeHourlyRate.validateEmployeeId` |
| `INVALID_START_MONTH` | `startMonth` が実在する `YYYY-MM-01`（`0001`〜`9999`年・`01`〜`12`月・`01`日）に違反 | `EmployeeHourlyRate.validateStartMonth` |
| `INVALID_HOURLY_RATE` | `hourlyRate` が `Number.isSafeInteger` かつ `>= 1` に違反 | `EmployeeHourlyRate.validateHourlyRate` |
| `EMPLOYEE_NOT_FOUND` | 新規登録時に指定 `employeeId` の `Employee` が存在しない | `EmployeeHourlyRate.validateEmployeeExists` |
| `DUPLICATE_RATE_KEY` | 新規登録時に同一 `(employeeId, startMonth)` が既に存在 | `EmployeeHourlyRate.validateNotDuplicate` |
| `RATE_NOT_FOUND` | 更新・削除対象の `(employeeId, startMonth)` が未登録 | `EmployeeHourlyRateService` |
| `RATE_USED_BY_WORK_HOURS` | 削除対象の有効期間内に `月別案件社員工数` が 1 件以上存在 | `EmployeeHourlyRate.validateDeletable` |

---

## 3. 論理従属導出と操作ルール

- **`effectiveEndDate` 算出 (`resolveEffectivePeriods`)**:
  1. 対象レコード群を `employeeId` ごとにグルーピングし、各グループ内を `startMonth` 昇順でソート。
  2. インデックス `i` について：
     - `i + 1 < group.length` の場合：`previousDayOfMonthStart(group[i + 1].startMonth)`（UTC で `Date.UTC(year, month - 1, 0)` を `YYYY-MM-DD` 整形）
     - 最終行の場合：`'9999-12-31'`
  3. 全体を `employeeId` 昇順 → `startMonth` 昇順で返却。
- **新規登録 (`register`)**:
  1. `EmployeeHourlyRate.create(...)` で単項目検証。
  2. `EmployeeRepository.findById(employeeId)` → `EmployeeHourlyRate.validateEmployeeExists(...)`。
  3. `EmployeeHourlyRateRepository.findByKey(employeeId, startMonth)` → `EmployeeHourlyRate.validateNotDuplicate(...)`。
  4. `EmployeeHourlyRateRepository.save(rate)`。
- **更新 (`update`)**:
  1. `EmployeeHourlyRateRepository.findByKey(employeeId, startMonth)`（不在なら `RATE_NOT_FOUND`）。
  2. `existing.withHourlyRate(hourlyRate)` で複合PK不変のまま単価更新 → `save(updated)`。
- **削除 (`delete`)**:
  1. `EmployeeHourlyRateRepository.findByKey(employeeId, startMonth)`（不在なら `RATE_NOT_FOUND`）。
  2. `EmployeeHourlyRateRepository.findByEmployeeId(employeeId)` と `MonthlyEmployeeWorkHoursRepository.findByEmployeeId(employeeId)` を並列取得。
  3. `EmployeeHourlyRate.validateDeletable(existing, sameEmployeeRates, workHoursList)` で有効期間内工数有無を検証（Option B2）。
  4. 通過時のみ `EmployeeHourlyRateRepository.delete(employeeId, startMonth)`。

---

## 4. 永続化スキーマ (LocalStorage)

### 4.1 `performanceflow:employee-hourly-rates`（S02 スキーマと完全互換）

```json
{
  "version": 1,
  "items": [
    { "employeeId": "EMP001", "startMonth": "2026-04-01", "hourlyRate": 10000 },
    { "employeeId": "EMP001", "startMonth": "2026-10-01", "hourlyRate": 11000 }
  ]
}
```

- **論理従属 `effectiveEndDate` は絶対に保存しない**（テストで保存 JSON に `effectiveEndDate` キーが存在しないことも明示検証する）。
- **本番初回起動（キー未存在）**: `items = []`（0 件開始）。
- **例外・破損時**: `JSON.parse` 失敗・スキーマ不正・ドメイン生成失敗・`localStorage` 例外時は安全にインメモリ保持へフォールバックし `StorageStatus` へ警告を記録する。

---

## 5. 正本 Seed Data と論理従属アサーション期待値（`tests/fixtures/seedData.ts`）

- **永続化投入用（既存 `SEED_EMPLOYEE_HOURLY_RATES` — 独立属性のみ 4 件）**:
  - `EMP001`: `2026-04-01` (`10000`), `2026-10-01` (`11000`)
  - `EMP002`: `2026-04-01` (`10000`), `2026-10-01` (`11000`)
- **論理従属アサーション期待値（新規 `EXPECTED_EMPLOYEE_HOURLY_RATE_END_DATES` — 非永続化・検証専用）**:
  - `(EMP001, 2026-04-01)` → `2026-09-30`
  - `(EMP001, 2026-10-01)` → `9999-12-31`
  - `(EMP002, 2026-04-01)` → `2026-09-30`
  - `(EMP002, 2026-10-01)` → `9999-12-31`
