# PerformanceFlow システム全体鳥瞰図・CRUDマトリクス (System Overview & CRUD Matrix)

本ドキュメントは、PerformanceFlow の全画面・機能境界と、データモデル正本（`.specify/memory/domain-model.md`）に定義された全19集約との操作関係（Create / Read / Update / Delete）を定める**システム全体の鳥瞰図（Overview）**である。

> [!IMPORTANT]
> - **1集約1エンティティ・1集約1画面の原則**: 全19集約それぞれに対し、1対1で対応する19画面（Command 13画面 ＋ Query 6画面）を定義する。
> - **単一トランザクション・単一集約の厳守**: すべての Command 画面（`S01`〜`S13`）において、`C / U / D` の書き込み対象となる集約は**必ず1つのみ**とし、他集約は参照（`R`）のみとする。
> - **Query 画面の副作用ゼロ原則**: 論理従属のみで構成される6集約（`S14`〜`S19`）はリポジトリへ永続化せず、一次データからオンデマンド算出して表示する読み取り専用（`R` のみ）画面とする。

---

## 1. システム全体データフロー（鳥瞰図）

マスタ定義から案件・契約、日々の原価入力（発注・社員工数・その他経費）、およびオンデマンド集計（月次単価展開・工数サマリ・月別原価・四半期業績）までの全体依存関係を示す。

```mermaid
flowchart LR
  subgraph G1["Phase 1: 基本マスタ (Command)"]
    S01["S01: Project<br/>プロジェクト"]
    S02["S02: Employee<br/>社員"]
    S03["S03: Partner<br/>発注先"]
    S04["S04: Member<br/>要員"]
    S05["S05: Quarter<br/>四半期区分"]
    S03 --> S04
  end

  subgraph G2["Phase 2: 単価履歴・案件契約 (Command)"]
    S06["S06: EmployeeHourlyRate<br/>社員時間単価"]
    S07["S07: MemberMonthlyRate<br/>要員別月単価"]
    S08["S08: Matter<br/>案件"]
    S09["S09: Contract<br/>案件明細"]
    S02 --> S06
    S04 --> S07
    S01 --> S08
    S08 --> S09
  end

  subgraph G3["Phase 3: 原価・工数・発注入力 (Command)"]
    S10["S10: Order<br/>発注"]
    S11["S11: OrderDetail<br/>注文明細"]
    S12["S12: MonthlyEmployeeWorkHours<br/>月別案件社員工数"]
    S13["S13: OtherExpense<br/>その他経費"]
    S09 --> S10
    S03 --> S10
    S10 --> S11
    S04 --> S11
    S09 --> S12
    S02 --> S12
    S09 --> S13
  end

  subgraph G4["Phase 4: 月次展開・サマリ・業績 (Query / 論理従属)"]
    S14["S14: MonthlyEmployeeHourlyRate<br/>月別社員時間単価"]
    S15["S15: MonthlyMemberRate<br/>月別要員月単価"]
    S16["S16: MonthlyEmployeeWorkSummary<br/>月別社員工数サマリ"]
    S17["S17: MonthlyMemberEffortSummary<br/>月別要員工数サマリ"]
    S18["S18: MonthlyContractCost<br/>月別案件明細原価"]
    S19["S19: QuarterlyContractPerformance<br/>四半期別案件明細業績"]

    S06 --> S14
    S07 --> S15
    S12 --> S16
    S11 --> S17
    S10 --> S18
    S11 --> S18
    S15 --> S18
    S12 --> S18
    S14 --> S18
    S13 --> S18
    S05 --> S18
    S18 --> S19
    S09 --> S19
    S05 --> S19
  end
```

---

## 2. 画面・機能一覧（全19画面）

英語シンボル名はすべて `.specify/memory/ubiquitous-language.md` および `.specify/memory/constitution.md` の命名規則に準拠する。

### 2.1 Command 画面一覧（書き込み・管理系：13画面）

| 画面ID | 推奨 Feature ID | 画面名 | 主対象集約（日本語 / 英語） | 主な UI コンポーネント | 適用ユースケース (UseCase) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `S01` | `001-project-management` | プロジェクト管理 | `プロジェクト` / `Project` | `ProjectForm.tsx` | `ProjectManagementUseCase` |
| `S02` | `002-employee-management` | 社員管理 | `社員` / `Employee` | `EmployeeForm.tsx` | `EmployeeManagementUseCase` |
| `S03` | `003-partner-management` | 発注先管理 | `発注先` / `Partner` | `PartnerForm.tsx` | `PartnerManagementUseCase` |
| `S04` | `004-member-management` | 要員管理 | `要員` / `Member` | `MemberForm.tsx` | `MemberManagementUseCase` |
| `S05` | `005-quarter-management` | 四半期区分マスタ管理 | `四半期区分` / `Quarter` | `QuarterForm.tsx` | `QuarterManagementUseCase` |
| `S06` | `006-employee-hourly-rate` | 社員時間単価管理 | `社員時間単価` / `EmployeeHourlyRate` | `EmployeeHourlyRateForm.tsx` | `EmployeeHourlyRateUseCase` |
| `S07` | `007-member-monthly-rate` | 要員別月単価管理 | `要員別月単価` / `MemberMonthlyRate` | `MemberMonthlyRateForm.tsx` | `MemberMonthlyRateUseCase` |
| `S08` | `008-matter-management` | 案件管理 | `案件` / `Matter` | `MatterForm.tsx` | `MatterManagementUseCase` |
| `S09` | `009-contract-management` | 案件明細管理 | `案件明細` / `Contract` | `ContractForm.tsx` | `ContractManagementUseCase` |
| `S10` | `010-order-management` | 発注管理 | `発注` / `Order` | `OrderForm.tsx` | `OrderManagementUseCase` |
| `S11` | `011-order-detail-management` | 注文明細管理 | `注文明細` / `OrderDetail` | `OrderDetailForm.tsx` | `OrderDetailManagementUseCase` |
| `S12` | `012-monthly-employee-work-hours` | 月別案件社員工数管理 | `月別案件社員工数` / `MonthlyEmployeeWorkHours` | `MonthlyEmployeeWorkHoursForm.tsx` | `MonthlyEmployeeWorkHoursUseCase` |
| `S13` | `013-other-expense-management` | その他経費管理 | `その他経費` / `OtherExpense` | `OtherExpenseForm.tsx` | `OtherExpenseManagementUseCase` |

### 2.2 Query 画面一覧（参照・集計系：6画面）

| 画面ID | 推奨 Feature ID | 画面名 | 主対象集約（日本語 / 英語） | 主な UI コンポーネント | 適用クエリ (Query) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `S14` | `014-monthly-employee-hourly-rate` | 月別社員時間単価照会 | `月別社員時間単価` / `MonthlyEmployeeHourlyRate` | `MonthlyEmployeeHourlyRateView.tsx` | `MonthlyEmployeeHourlyRateQuery` |
| `S15` | `015-monthly-member-rate` | 月別要員月単価照会 | `月別要員月単価` / `MonthlyMemberRate` | `MonthlyMemberRateView.tsx` | `MonthlyMemberRateQuery` |
| `S16` | `016-monthly-employee-work-summary` | 月別社員工数サマリ照会 | `月別社員工数サマリ` / `MonthlyEmployeeWorkSummary` | `MonthlyEmployeeWorkSummaryView.tsx` | `MonthlyEmployeeWorkSummaryQuery` |
| `S17` | `017-monthly-member-effort-summary` | 月別要員工数サマリ照会 | `月別要員工数サマリ` / `MonthlyMemberEffortSummary` | `MonthlyMemberEffortSummaryView.tsx` | `MonthlyMemberEffortSummaryQuery` |
| `S18` | `018-monthly-contract-cost` | 月別案件明細原価照会 | `月別案件明細原価` / `MonthlyContractCost` | `MonthlyContractCostView.tsx` | `MonthlyContractCostQuery` |
| `S19` | `019-quarterly-contract-performance` | 四半期別案件明細業績照会 | `四半期別案件明細業績` / `QuarterlyContractPerformance` | `QuarterlyContractPerformanceView.tsx` | `QuarterlyContractPerformanceQuery` |

---

## 3. CRUDマトリクス

記号の凡例：
- **C**: 作成（Create） / **R**: 参照（Read） / **U**: 更新（Update） / **D**: 削除（Delete）
- **R(導出)**: 永続化されていない論理従属データを一次データからオンデマンド算出して参照
- **R(検証)**: FK参照整合チェック、削除時の子レコード存在確認、または複数集約相関制約の検証のための読み取り

### 3.1 永続化対象エンティティ（13集約）に対する CRUD マトリクス

| 画面ID | 画面名 | 種別 | `Project` | `Employee` | `Partner` | `Member` | `Quarter` | `EmployeeHourlyRate` | `MemberMonthlyRate` | `Matter` | `Contract` | `Order` | `OrderDetail` | `MonthlyEmployeeWorkHours` | `OtherExpense` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `S01` | プロジェクト管理 | Cmd | **CRUD** | | | | | | | R(検証) | | | | | |
| `S02` | 社員管理 | Cmd | | **CRUD** | | | | R(検証) | | | | | | R(検証) | |
| `S03` | 発注先管理 | Cmd | | | **CRUD** | R(検証) | | | | | | R(検証) | | | |
| `S04` | 要員管理 | Cmd | | | R | **CRUD** | | | R(検証) | | | | R(検証) | | |
| `S05` | 四半期区分マスタ管理 | Cmd | | | | | **CRUD** | | | | | | | | |
| `S06` | 社員時間単価管理 | Cmd | | R | | | | **CRUD** | | | | | | R(検証) | |
| `S07` | 要員別月単価管理 | Cmd | | | | R | | | **CRUD** | | | | | | |
| `S08` | 案件管理 | Cmd | R | | | | | | | **CRUD** | R(検証) | | | | |
| `S09` | 案件明細管理 | Cmd | R | | | | | R | R | R | **CRUD** | R | R | R | R |
| `S10` | 発注管理 | Cmd | | | R | | | | R | | R | **CRUD** | R | | |
| `S11` | 注文明細管理 | Cmd | | | | R | | | R | | R(検証) | R | **CRUD** | | |
| `S12` | 月別案件社員工数管理 | Cmd | | R | | | | R | | | R | | | **CRUD** | |
| `S13` | その他経費管理 | Cmd | | | | | | | | | R | | | | **CRUD** |
| `S14` | 月別社員時間単価照会 | Qry | | R | | | | R | | | | | | R | |
| `S15` | 月別要員月単価照会 | Qry | | | | R | | | R | | | R | R | | |
| `S16` | 月別社員工数サマリ照会 | Qry | | R | | | | | | | | | | R | |
| `S17` | 月別要員工数サマリ照会 | Qry | | | | R | | | | | | R | R | | |
| `S18` | 月別案件明細原価照会 | Qry | | | | | R | R | R | | R | R | R | R | R |
| `S19` | 四半期別案件明細業績照会 | Qry | R | | | | R | R | R | R | R | R | R | R | R |

> [!NOTE]
> - すべての Command 画面（`S01`〜`S13`）の行において、**太字の `CRUD` は必ず1列のみ**であることを確認済み（単一集約原則の機械的検証）。
> - `S09`（案件明細管理）が `Order`・`OrderDetail`・`MonthlyEmployeeWorkHours`・`OtherExpense`・単価履歴を `R` 参照するのは、論理従属項目（`製造原価`・`粗利`・`粗利率`）の算出表示および相関制約（`粗利率 > 0.05`）の検証のためであり、これらへの書き込みは一切行わない。

### 3.2 論理従属サマリ・展開・集計（6集約）の導出・参照マトリクス

以下6集約は PK 以外の全属性が「論理従属」であるため、永続化（`C / U / D`）は存在せず、すべて一次データからオンデマンド算出（`R(導出)`）される。

| 画面ID | 画面名 | `MonthlyEmployeeHourlyRate` | `MonthlyMemberRate` | `MonthlyEmployeeWorkSummary` | `MonthlyMemberEffortSummary` | `MonthlyContractCost` | `QuarterlyContractPerformance` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `S09` | 案件明細管理 | | | | | R(導出) | R(導出) |
| `S11` | 注文明細管理 | | R(導出) | | R(検証) | | |
| `S12` | 月別案件社員工数管理 | R(導出) | | R(検証) | | | |
| `S14` | 月別社員時間単価照会 | **R(導出)** | | | | | |
| `S15` | 月別要員月単価照会 | | **R(導出)** | | | | |
| `S16` | 月別社員工数サマリ照会 | | | **R(導出)** | | | |
| `S17` | 月別要員工数サマリ照会 | | | | **R(導出)** | | |
| `S18` | 月別案件明細原価照会 | R(導出) | R(導出) | | | **R(導出)** | |
| `S19` | 四半期別案件明細業績照会 | R(導出) | R(導出) | | | R(導出) | **R(導出)** |

---

## 4. 複数集約にまたがる制約・導出ロジックの責務配置

`.specify/memory/constitution.md` の原則に従い、複数集約を跨ぐ制約検証および導出計算はアプリケーションサービスに直書きせず、以下のドメイン層（エンティティ検証メソッドまたは `*DomainService`）へカプセル化する。

| 対象ルール / 導出ロジック | 関連画面 | 参照する一次データ | ドメイン層の実装先（推奨） |
| :--- | :--- | :--- | :--- |
| `月別社員工数サマリ.合計作業時間 < 180` | `S12`, `S16` | `MonthlyEmployeeWorkHours`（同一社員×年月） | `MonthlyEmployeeWorkHours.validateMonthlyLimit(...)` または `EmployeeWorkSummaryDomainService` |
| `月別要員工数サマリ.合計工数 < 1.1` | `S11`, `S17` | `Order`, `OrderDetail`（同一要員×年月） | `OrderDetail.validateMonthlyEffortLimit(...)` または `MemberEffortSummaryDomainService` |
| `案件明細.粗利率 > 0.05` | `S09`（および原価入力時の確認） | `Contract` ＋ 原価系一次データ群 | `Contract.validateGrossProfitMargin(manufacturingCost)` |
| `案件明細` の期間包含（`案件.開始日 ≦ 案件明細.開始日` かつ `案件明細.終了日 ≦ 案件.終了日`） | `S09`, `S08` | `Matter`, `Contract` | `Contract.validateWithinMatterPeriod(matter)` / `Matter.validateCoversContracts(contracts)` |
| `注文明細` の所属会社一致（`要員.所属会社ID = 発注.発注先ID`）および `発注工数` 範囲（0〜1・小数1桁） | `S11` | `Order`, `Member`, `OrderDetail` | `OrderDetail.validateMemberPartner(member, order)` |
| `その他経費.発生日` の契約期間内制約（`案件明細.開始日 ≦ 発生日 ≦ 案件明細.終了日`） | `S13` | `Contract`, `OtherExpense` | `OtherExpense.validateWithinContractPeriod(contract)` |
| `月別案件明細原価.年月` の契約期間月制約（`案件明細.開始日`の月 ≦ `年月` ≦ `案件明細.終了日`の月） | `S10`, `S12`, `S18` | `Contract`, `Order`, `MonthlyEmployeeWorkHours` | `ContractCostPeriodDomainService`（または各エンティティの期間月検証メソッド） |
| 単価履歴の有効期間解決（`effectiveStartMonth`, `effectiveEndDate`, 適用単価）および適用期間内実績あり時の削除保護 | `S06`, `S07`, `S11`, `S12`, `S14`, `S15`, `S18`, `S19` | `EmployeeHourlyRate` / `MemberMonthlyRate` / `MonthlyEmployeeWorkHours` | `EffectiveRateDomainService`（または各単価履歴エンティティの静的解決・削除検証メソッド） |
| 月別案件明細原価・会計年度・四半期区分の算出 | `S18`, `S19`, `S09` | `Order`, `OrderDetail`, `MonthlyEmployeeWorkHours`, `OtherExpense`, 単価履歴 | `ContractCostCalculationDomainService` |
| 四半期別案件明細業績（進行基準売上・粗利・粗利率）の算出 | `S19`, `S09` | `Contract`, `MonthlyContractCost`（算出結果） | `ContractPerformanceDomainService` |

---

## 5. 推奨開発フェーズ（依存順ロードマップ）

FK 依存とデータ生成順序に基づき、以下の4フェーズ順で機能を積み上げることを推奨する。

1. **Phase 1（基本マスタ基盤）**: `S01`（プロジェクト）→ `S02`（社員）→ `S03`（発注先）→ `S04`（要員）→ `S05`（四半期区分）
2. **Phase 2（単価履歴・案件・契約）**: `S06`（社員時間単価）→ `S07`（要員別月単価）→ `S08`（案件）→ `S09`（案件明細）
3. **Phase 3（原価・工数・発注トランザクション）**: `S10`（発注）→ `S11`（注文明細）→ `S12`（月別案件社員工数）→ `S13`（その他経費）
4. **Phase 4（月次展開・サマリ・原価・四半期業績 Query）**: `S14`（月別社員時間単価）→ `S15`（月別要員月単価）→ `S16`（月別社員工数サマリ）→ `S17`（月別要員工数サマリ）→ `S18`（月別案件明細原価）→ `S19`（四半期別案件明細業績）

---

## 6. 将来の「物理従属」導入時の拡張方針

現時点で `S14`〜`S19` はすべて論理従属による Query 専用画面だが、将来的にいずれかの集約に「物理従属」属性を追加して永続化対象へ変更する場合は、`.specify/memory/constitution.md`（v2.5.0+）に従い以下を適用する。

- 該当集約に対応する `<EntityName>Repository` を追加し、物理従属の保存先を整備する。
- 既存の Query 画面（`*View.tsx` / `*QueryService`）は副作用ゼロの読み取り専用のまま維持し、別集約の一次データから物理従属を再計算・書き戻すための **「明示的な最新化・再計算ユースケース（Command：`Refresh*UseCase` / `Refresh*Service`）」** を別トランザクションとして独立追加する。
- 参照画面上には、その再計算 Command を起動する「最新化ボタン」等を配置し、単一集約原則を維持したまま整合性を最新化する。
