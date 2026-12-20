# データモデル設計 (Data Model): 社員管理 (S02)

**Feature**: `002-employee-management` | **Date**: 2026-12-20
**正本参照**: [domain-model.md](../../.specify/memory/domain-model.md) / [ubiquitous-language.md](../../.specify/memory/ubiquitous-language.md) / [crud-matrix.md](../../.specify/memory/crud-matrix.md)

---

## 1. 対象エンティティ定義

### 1.1 `Employee`（`社員`）— 主対象集約ルート（C / R / U / D）

| フィールド名 | 日本語名 | TypeScript 型 | PK / UQ | 属性区分 | 制約・定義域（正本＋Clarifications 継承） |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `Employee.employeeId` | `社員ID` | `string` | PK | 独立 | ・形式: `/^EMP(?!000)\d{3}$/`（`EMP001`〜`EMP999` の3桁ゼロ埋め自然数、`EMP000` 不可）<br>・生成後は不変（変更禁止）<br>・新規登録時はリポジトリの `nextIdentity()` による単調増加自動採番（削除済み番号は再利用しない） |
| `Employee.employeeName` | `社員名` | `string` | —（UQなし） | 独立 | ・前後空白（半角・全角スペース等）トリミング後に評価・保持<br>・長さ: 1文字以上 255文字以下（空文字・空白のみ・256文字以上は不可）<br>・一意制約なし（同姓同名の登録・更新を警告・確認なしで許容） |

- **論理従属属性**: なし
- **物理従属属性**: なし
- **不変性**: 全プロパティ `readonly`。名称変更時は新しい `Employee` インスタンスを返す `withEmployeeName(newName: string): Employee` を提供する。

### 1.2 `EmployeeHourlyRate`（`社員時間単価`）— 参照専用集約（R(検証) のみ）

`S02` では削除時の参照整合性検証（FK `社員時間単価.社員ID` の存在確認）にのみ使用する。`S02` からの書き込みは一切禁止する。

| フィールド名 | 日本語名 | TypeScript 型 | PK / FK | 属性区分 | `S02` における利用目的 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `EmployeeHourlyRate.employeeId` | `社員ID` | `string` | PK / FK (`Employee.employeeId`) | 独立 | 削除対象社員に紐づく社員時間単価が1件以上存在するかの判定 |
| `EmployeeHourlyRate.startMonth` | `開始年月` | `string` | PK | 独立 | Seed Data 整合保持用（`YYYY-MM-01`） |
| `EmployeeHourlyRate.hourlyRate` | `単価` | `number` | — | 独立 | Seed Data 整合保持用（円/時間） |

> [!NOTE]
> `終了年月日`（`effectiveEndDate`）は論理従属属性のため、永続化レコードおよび Seed Data 初期投入用オブジェクトには含めない（憲法 5.2 節準拠）。

### 1.3 `MonthlyEmployeeWorkHours`（`月別案件社員工数`）— 参照専用集約（R(検証) のみ）

`S02` では削除時の参照整合性検証（FK `月別案件社員工数.社員ID` の存在確認）にのみ使用する。`S02` からの書き込みは一切禁止する。

| フィールド名 | 日本語名 | TypeScript 型 | PK / FK | 属性区分 | `S02` における利用目的 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `MonthlyEmployeeWorkHours.contractId` | `契約ID` | `string` | PK / FK | 独立 | Seed Data 整合保持用 |
| `MonthlyEmployeeWorkHours.employeeId` | `社員ID` | `string` | PK / FK (`Employee.employeeId`) | 独立 | 削除対象社員に紐づく月別案件社員工数が1件以上存在するかの判定 |
| `MonthlyEmployeeWorkHours.yearMonth` | `年月` | `string` | PK / FK | 独立 | Seed Data 整合保持用（`YYYY-MM-01`） |
| `MonthlyEmployeeWorkHours.workHours` | `作業時間` | `number` | — | 独立 | Seed Data 整合保持用（時間・整数） |

> [!NOTE]
> `単価`（`hourlyRate`）および `加工費`（`laborCost`）は論理従属属性のため、永続化レコードおよび Seed Data 初期投入用オブジェクトには含めない（憲法 5.2 節準拠）。

---

## 2. ドメイン層ビジネスルール・検証メソッド設計

| メソッド / ルール | 責務・検証内容 | 違反時の例外 / エラーコード |
| :--- | :--- | :--- |
| `Employee.create(props)` / `constructor` | `Employee.employeeId` 形式検証（`/^EMP(?!000)\d{3}$/`）および `Employee.employeeName` トリミング＋文字数検証（1〜255文字）を強制実行 | `INVALID_EMPLOYEE_ID` / `INVALID_EMPLOYEE_NAME` |
| `employee.withEmployeeName(newName)` | `employeeId` を不変のまま維持し、新しい `employeeName` を検証した新インスタンスを返却 | `INVALID_EMPLOYEE_NAME` |
| `Employee.validateDeletable(refs, employeeId)` | `refs.hasHourlyRates` または `refs.hasWorkHours` が `true` の場合に削除を拒否し、該当する参照先名称（`社員時間単価`・`月別案件社員工数`）をすべて明示したメッセージで例外送出 | `EMPLOYEE_HAS_RELATED_RECORDS` |
| `Employee.formatEmployeeId(sequence)` / `parseSequence(employeeId)` | 単調増加連番（1〜999）と `EMPnnn` 形式の相互変換、999 超過時は採番上限エラー | `INVALID_EMPLOYEE_ID` / `EMPLOYEE_ID_EXHAUSTED` |
| `employee.matchesKeyword(keyword)` | 前後空白トリミング後のキーワードが空なら `true`、それ以外は `employeeId` または `employeeName` の文字列部分一致（大文字・小文字および全角・半角区別）を判定 | —（純粋判定メソッド） |

---

## 3. 永続化ストレージスキーマ（LocalStorage）

- **キー名（`storageKeys.ts` 定数管理）**:
  - 社員: `performanceflow:employees`
  - 社員時間単価（参照専用）: `performanceflow:employee-hourly-rates`
  - 月別案件社員工数（参照専用）: `performanceflow:monthly-employee-work-hours`
- **保存 JSON 構造（`performanceflow:employees`）**:
  ```json
  {
    "version": 1,
    "lastSequence": 0,
    "items": []
  }
  ```
- **ライフサイクル規則**:
  1. 本番初回起動（キー未存在）は `lastSequence: 0, items: []`（0件）で初期化。
  2. 新規採番（`nextIdentity()`）は `lastSequence + 1` から `EMP001`〜`EMP999` を生成し、999 超過時は `EMPLOYEE_ID_EXHAUSTED` を送出。
  3. 削除（`delete(employeeId)`）時は `lastSequence` を減算しない（単調増加維持）。
  4. シードデータ投入時は投入済みIDの最大番号（`EMP002` なら `2`）以上に `lastSequence` を同期。
  5. `localStorage` アクセス例外・破損 JSON・不正スキーマ検出時はクラッシュさせずインメモリへ安全フォールバックし、警告状態を保持・UI 通知可能とする。

---

## 4. 正本シードデータ（テスト & Dev Portal 共通フィクスチャ）

[domain-model.md](../../.specify/memory/domain-model.md) の独立属性のみを `tests/fixtures/seedData.ts` へ追加する。

### `Employee` Seed Data

| `employeeId` | `employeeName` |
| :--- | :--- |
| `EMP001` | `トム・デマルコ` |
| `EMP002` | `ロバート・マーチン` |

### `EmployeeHourlyRate` Seed Data（参照整合性テスト用・独立属性のみ）

| `employeeId` | `startMonth` | `hourlyRate` |
| :--- | :--- | :---: |
| `EMP001` | `2026-04-01` | `10000` |
| `EMP001` | `2026-10-01` | `11000` |
| `EMP002` | `2026-04-01` | `10000` |
| `EMP002` | `2026-10-01` | `11000` |

### `MonthlyEmployeeWorkHours` Seed Data（参照整合性テスト用・独立属性のみ）

| `contractId` | `employeeId` | `yearMonth` | `workHours` |
| :--- | :--- | :--- | :---: |
| `CN001` | `EMP001` | `2026-08-01` | `160` |
| `CN001` | `EMP001` | `2026-09-01` | `160` |
| `CN002` | `EMP001` | `2026-10-01` | `160` |
| `CN002` | `EMP001` | `2026-11-01` | `160` |
| `CN003` | `EMP002` | `2026-10-01` | `60` |
| `CN003` | `EMP002` | `2026-11-01` | `60` |
| `CN003` | `EMP002` | `2026-12-01` | `60` |
| `CN003` | `EMP002` | `2027-01-01` | `60` |
