# ユビキタス言語辞書 (Ubiquitous Language Glossary)

本ドキュメントは、PerformanceFlow における業務用語（日本語）とプログラムコード上の英語シンボル名（TypeScript のクラス・型・プロパティ・リポジトリ名）の対応を定める**唯一の正本（Single Source of Truth）**である。

> [!IMPORTANT]
> - すべての機能仕様書（`spec.md`）、設計書（`plan.md`）、およびソースコードは、本辞書の英語シンボル名・単位・型定義に厳格に従わなければならない。
> - 個別機能の `spec.md` に掲載する用語対訳表は、本辞書から対象機能で扱う用語を抜粋して記載し、機能独自の別名（例：`Contract` を別機能で `DealDetail` と呼ぶ等）を新規作成することを禁止する。
> - 新しい業務概念やエンティティを追加する場合は、個別仕様書やコードの記述に先立ち、まず本辞書および `.specify/memory/domain-model.md` を更新すること。

---

## 1. 混同防止ルール（重要用語の区別）

本ドメインで特に取り違えが発生しやすい概念を、英語シンボル名レベルで明確に区別する。

| 混同しやすい概念ペア | 本プロジェクトでの正式マッピング | 意図・防止するバグ |
| :--- | :--- | :--- |
| `社員` vs `要員` | `Employee`（自社社員） vs `Member`（発注先所属の外部要員） | 自社社員とパートナー要員の混同 |
| `作業時間`（時間） vs `工数`（人月） | `workHours`（時間・整数） vs `manMonths`（人月・小数） | 時間（例: 160h）と人月（例: 1.0人月）の単位混同 |
| 3種類の `単価` | `contractUnitPrice`（契約人月単価） / `hourlyRate`（社員時給） / `monthlyRate`・`orderUnitPrice`（要員月単価） | 売上側単価・時給・外注月単価の混同 |
| `プロジェクト` vs `案件` vs `案件明細` | `Project` ＞ `Matter` ＞ `Contract`（PK: `contractId`） | 3階層の親子関係および契約単位の取り違え |

---

## 2. エンティティ / 集約名マッピング（全19テーブル）

`.specify/memory/domain-model.md` に定義された全19集約と、対応する TypeScript シンボル名の正本マッピングである。

| 日本語名（正本テーブル名） | 英語クラス / 型名 | リポジトリ名（永続化対象時） | 役割分類 | 主キー (PK) | 概要 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `プロジェクト` | `Project` | `ProjectRepository` | 基本（親） | `projectId` | 最上位のプロジェクト単位 |
| `案件` | `Matter` | `MatterRepository` | 基本（親） | `projectId`, `matterId` | プロジェクト配下の個別開発案件 |
| `案件明細` | `Contract` | `ContractRepository` | 基本（契約単位） | `contractId` | 契約単位の工数・単価および売上/原価/粗利の集約 |
| `発注` | `Order` | `OrderRepository` | トランザクション | `orderId` | 契約×発注先×年月ごとの外注発注ヘッダ |
| `注文明細` | `OrderDetail` | `OrderDetailRepository` | トランザクション | `orderId`, `memberId` | 発注配下の外部要員別の発注工数・発注額明細 |
| `月別案件社員工数` | `MonthlyEmployeeWorkHours` | `MonthlyEmployeeWorkHoursRepository` | トランザクション | `contractId`, `employeeId`, `yearMonth` | 契約×社員×年月ごとの自社作業時間・加工費 |
| `その他経費` | `OtherExpense` | `OtherExpenseRepository` | トランザクション | `contractId`, `incurredDate`, `lineNo` | 契約に紐づくサーバー費・ライセンス料等の諸経費 |
| `社員` | `Employee` | `EmployeeRepository` | マスタ | `employeeId` | 自社社員マスタ |
| `社員時間単価` | `EmployeeHourlyRate` | `EmployeeHourlyRateRepository` | 単価履歴マスタ | `employeeId`, `startMonth` | 社員ごとの適用開始年月別・時間単価マスタ |
| `発注先` | `Partner` | `PartnerRepository` | マスタ | `partnerId` | 外注先（ビジネスパートナー）会社マスタ |
| `要員` | `Member` | `MemberRepository` | マスタ | `memberId` | 発注先（パートナー）に所属する外部要員マスタ |
| `要員別月単価` | `MemberMonthlyRate` | `MemberMonthlyRateRepository` | 単価履歴マスタ | `memberId`, `startMonth` | 外部要員ごとの適用開始年月別・月単価マスタ |
| `四半期区分` | `Quarter` | `QuarterRepository` | 区分マスタ | `quarterCode` | `1Q`〜`4Q` の四半期・上期/下期・表示期間マスタ |
| `月別社員工数サマリ` | `MonthlyEmployeeWorkSummary` | —（論理従属サマリ） | 論理従属サマリ | `employeeId`, `yearMonth` | 社員×年月ごとの合計作業時間サマリ（`< 180` 制約） |
| `月別要員工数サマリ` | `MonthlyMemberEffortSummary` | —（論理従属サマリ） | 論理従属サマリ | `memberId`, `yearMonth` | 要員×年月ごとの合計発注工数サマリ（`< 1.1` 制約） |
| `月別社員時間単価` | `MonthlyEmployeeHourlyRate` | —（論理従属展開） | 論理従属展開 | `employeeId`, `yearMonth` | 社員×年月に対する有効適用単価の月次展開ビュー |
| `月別要員月単価` | `MonthlyMemberRate` | —（論理従属展開） | 論理従属展開 | `memberId`, `yearMonth` | 要員×年月に対する有効適用月単価の月次展開ビュー |
| `月別案件明細原価` | `MonthlyContractCost` | —（論理従属集計） | 論理従属集計 | `contractId`, `yearMonth` | 契約×年月ごとの製造原価（発注＋加工費＋その他経費） |
| `四半期別案件明細業績` | `QuarterlyContractPerformance` | —（論理従属集計） | 論理従属集計 | `contractId`, `fiscalYear`, `quarterCode` | 契約×会計年度×四半期ごとの進行基準売上・原価・粗利 |

> [!NOTE]
> 将来、上記「論理従属サマリ / 展開 / 集計」のいずれかに「物理従属」属性を導入し永続化対象とする場合は、該当エンティティに対応する `<EntityName>Repository` を追加して管理する。

---

## 3. 属性（カラム）名マッピング

### 3.1 共通・横断属性（識別子・日付・期間・金額・工数）

| 日本語カラム名 | 英語プロパティ名 | TypeScript型 | 単位 / フォーマット / 備考 |
| :--- | :--- | :--- | :--- |
| `プロジェクトID` | `projectId` | `string` | `PJnnn`（例: `PJ001`） |
| `プロジェクト名` | `projectName` | `string` | 一意制約（UQ1） |
| `案件ID` | `matterId` | `string` | `AKnnn`（例: `AK001`） |
| `案件名` | `matterName` | `string` | — |
| `契約ID` | `contractId` | `string` | `CNnnn`（例: `CN001`） |
| `注文ID` | `orderId` | `string` | `ORDnnn`（例: `ORD001`） |
| `社員ID` | `employeeId` | `string` | `EMPnnn`（例: `EMP001`） |
| `社員名` | `employeeName` | `string` | — |
| `発注先ID` / `所属会社ID` | `partnerId` | `string` | `BPnnn`（例: `BP001`）。`要員` の `所属会社ID` も参照先と統一し `partnerId` を用いる |
| `発注先名` | `partnerName` | `string` | 一意制約（UQ1） |
| `要員ID` | `memberId` | `string` | `MEMnnn`（例: `MEM001`） |
| `氏名`（要員） | `memberName` | `string` | 他マスタ名称（`employeeName` 等）と命名形式を統一 |
| `年月` | `yearMonth` | `string` | `YYYY-MM-01` 形式（月初日固定） |
| `開始年月` | `startMonth` | `string` | `YYYY-MM-01` 形式（単価履歴の適用開始年月） |
| `有効化開始年月` | `effectiveStartMonth` | `string` | `YYYY-MM-01` 形式（論理従属：適用された単価履歴の開始年月） |
| `終了年月日` | `effectiveEndDate` | `string` | `YYYY-MM-DD` 形式（論理従属：次期間の開始前日、最終行は `9999-12-31`） |
| `発生日` | `incurredDate` | `string` | `YYYY-MM-DD` 形式 |
| `発生年月` | `incurredMonth` | `string` | `YYYY-MM-01` 形式（論理従属：`発生日` の属する月初日） |
| `開始日` / `終了日`（案件） | `startDate` / `endDate` | `string` | `YYYY-MM-DD` 形式 |
| `案件開始日` / `案件終了日`（案件明細） | `contractStartDate` / `contractEndDate` | `string` | `YYYY-MM-DD` 形式（`contractStartDate < contractEndDate`） |
| `会計年度` | `fiscalYear` | `string` | `YYYY-04-01` 形式（4月始まり年度開始日） |
| `四半期区分` | `quarterCode` | `string` | `'1Q' \| '2Q' \| '3Q' \| '4Q'` |
| `期区分` | `halfYearType` | `string` | `'上期' \| '下期'` |
| `期間` | `periodLabel` | `string` | 表示用期間テンプレート文字列 |
| `行No` | `lineNo` | `number` | 整数（同日・同契約内の明細連番） |
| `契約工数` | `contractManMonths` | `number` | 人月（小数可） |
| `発注工数` | `orderManMonths` | `number` | 人月（小数可） |
| `合計工数` | `totalManMonths` | `number` | 人月（小数可・論理従属） |
| `作業時間` | `workHours` | `number` | 時間（整数） |
| `合計作業時間` | `totalWorkHours` | `number` | 時間（整数・論理従属） |
| `契約単価` | `contractUnitPrice` | `number` | 円 / 人月（整数） |
| `単価`（社員時間単価系） | `hourlyRate` | `number` | 円 / 時間（整数） |
| `月単価`（要員月単価系） | `monthlyRate` | `number` | 円 / 人月（整数） |
| `発注単価`（注文明細） | `orderUnitPrice` | `number` | 円 / 人月（整数・論理従属：適用月単価） |
| `売上` | `revenue` | `number` | 円（整数・論理従属） |
| `製造原価` | `manufacturingCost` | `number` | 円（整数・論理従属） |
| `粗利` | `grossProfit` | `number` | 円（整数・論理従属） |
| `粗利率` | `grossProfitMargin` | `number` | 比率（小数点以下第3位を四捨五入し小数第2位まで・論理従属） |
| `加工費` | `laborCost` | `number` | 円（整数・論理従属：`hourlyRate * workHours`） |
| `発注額` / `合計発注額` | `orderAmount` / `totalOrderAmount` | `number` | 円（整数・論理従属） |
| `金額`（その他経費） | `amount` | `number` | 円（整数） |
| `摘要`（その他経費） | `description` | `string` | 経費の内容説明 |

### 3.2 テーブル別プロパティ一覧（参照用クイックリファレンス）

| 英語クラス / 型名 | 独立プロパティ | 論理従属プロパティ |
| :--- | :--- | :--- |
| `Project` | `projectId`, `projectName` | — |
| `Matter` | `projectId`, `matterId`, `matterName`, `startDate`, `endDate` | — |
| `Contract` | `contractId`, `projectId`, `matterId`, `contractStartDate`, `contractEndDate`, `contractManMonths`, `contractUnitPrice` | `revenue`, `manufacturingCost`, `grossProfit`, `grossProfitMargin` |
| `Order` | `orderId`, `contractId`, `partnerId`, `yearMonth` | `totalManMonths`, `totalOrderAmount` |
| `OrderDetail` | `orderId`, `memberId`, `orderManMonths` | `orderUnitPrice`, `yearMonth`, `partnerId`, `orderAmount` |
| `MonthlyEmployeeWorkHours` | `contractId`, `employeeId`, `yearMonth`, `workHours` | `hourlyRate`, `laborCost` |
| `OtherExpense` | `contractId`, `incurredDate`, `lineNo`, `amount`, `description` | `incurredMonth` |
| `Employee` | `employeeId`, `employeeName` | — |
| `EmployeeHourlyRate` | `employeeId`, `startMonth`, `hourlyRate` | `effectiveEndDate` |
| `Partner` | `partnerId`, `partnerName` | — |
| `Member` | `memberId`, `partnerId`, `memberName` | — |
| `MemberMonthlyRate` | `memberId`, `startMonth`, `monthlyRate` | `effectiveEndDate` |
| `Quarter` | `quarterCode`, `halfYearType`, `periodLabel` | — |
| `MonthlyEmployeeWorkSummary` | `employeeId`, `yearMonth` | `totalWorkHours` |
| `MonthlyMemberEffortSummary` | `memberId`, `yearMonth` | `totalManMonths` |
| `MonthlyEmployeeHourlyRate` | `employeeId`, `yearMonth` | `effectiveStartMonth`, `hourlyRate` |
| `MonthlyMemberRate` | `memberId`, `yearMonth` | `effectiveStartMonth`, `monthlyRate` |
| `MonthlyContractCost` | `contractId`, `yearMonth` | `manufacturingCost`, `fiscalYear`, `quarterCode` |
| `QuarterlyContractPerformance` | `contractId`, `fiscalYear`, `quarterCode` | `revenue`, `manufacturingCost`, `grossProfit`, `grossProfitMargin` |

---

## 4. 識別子（ID）採番フォーマット規約

| 対象エンティティ | IDプロパティ | フォーマット | 例 | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| `Project` | `projectId` | `PJ` + 3桁連番（`PJnnn`） | `PJ001` | 正本定義域あり |
| `Matter` | `matterId` | `AK` + 3桁連番（`AKnnn`） | `AK001` | 正本定義域あり |
| `Contract` | `contractId` | `CN` + 3桁連番（`CNnnn`） | `CN001` | 正本定義域あり |
| `Order` | `orderId` | `ORD` + 3桁連番（`ORDnnn`） | `ORD001` | 正本定義域あり |
| `Employee` | `employeeId` | `EMP` + 3桁連番（`EMPnnn`） | `EMP001` | Seed Data 慣例 |
| `Partner` | `partnerId` | `BP` + 3桁連番（`BPnnn`） | `BP001` | Seed Data 慣例 |
| `Member` | `memberId` | `MEM` + 3桁連番（`MEMnnn`） | `MEM001` | Seed Data 慣例 |

---

## 5. 業務概念・計算ルール用語

| 業務概念 | 英語表現（コード / 設計用） | 定義・ルール |
| :--- | :--- | :--- |
| **進行基準売上** | Percentage-of-Completion Revenue | 四半期別の売上按分方式。`総売上 × 当四半期製造原価 ÷ 総製造原価`（小数点以下第1位を四捨五入して整数化） |
| **会計年度** | Fiscal Year (`fiscalYear`) | 4月始まり・翌年3月終わり。1〜3月は前年、4〜12月は当年を年度とし、`YYYY-04-01` 形式で表現する |
| **四半期区分** | Quarter (`quarterCode`) | 4〜6月 = `1Q`（上期）、7〜9月 = `2Q`（上期）、10〜12月 = `3Q`（下期）、1〜3月 = `4Q`（下期） |
| **粗利 / 粗利率** | Gross Profit / Gross Profit Margin | `粗利 = 売上 - 製造原価`、`粗利率 = 粗利 ÷ 売上`（小数点以下第3位を四捨五入し常時小数2桁）。案件明細では `粗利率 > 0.05` が制約 |
| **有効期間（単価履歴）** | Effective Period | 同一社員/要員内で `startMonth` 昇順に並べ、次の `startMonth` の前日を `effectiveEndDate`、最終行は `9999-12-31` とする |
