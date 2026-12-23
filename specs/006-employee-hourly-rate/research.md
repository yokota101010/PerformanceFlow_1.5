# Phase 0 技術決定・リサーチ記録: 社員時間単価管理 (S06)

**Feature**: `006-employee-hourly-rate` (`S06` 社員時間単価管理) | **Date**: 2026-12-23

本ドキュメントは、S06（社員時間単価管理）の実装計画における主要な設計判断・根拠・却下した代替案を記録する。

---

## 決定 1: 論理従属 `終了年月日`（`effectiveEndDate`）の非永続化と全履歴ベース算出

- **Decision**:
  - `effectiveEndDate` は `EmployeeHourlyRateProps` および LocalStorage 永続化データに一切含めず、ドメイン層（`EmployeeHourlyRate.resolveEffectivePeriods`）で同一 `employeeId` グループ内の `startMonth` 昇順ソート結果からオンデマンド算出する。
  - 暦日前日の計算（`previousDayOfMonthStart`）は `Date.UTC(year, month - 1, 0)` を用いてタイムゾーン非依存で厳密算出する（うるう年・平年・年跨ぎ・30/31日月すべて正確）。
  - `EmployeeHourlyRateQueryService.list(criteria)` では、**必ず全履歴に対して `resolveEffectivePeriods` を実行した後に** `keyword` / `employeeId` フィルタを適用する。
- **Rationale**:
  - 憲法 2.2 節（論理従属は永続化禁止・参照時都度算出）および `domain-model.md` の導出式に厳格に準拠するため。
  - フィルタ適用後に終了日を算出すると、次期レコードがフィルタで除外された行が誤って `9999-12-31` になるバグが発生するため、全履歴基準での先行算出を構造的に強制する。
- **Alternatives considered**:
  - *`save` / `delete` のたびに隣接レコードの `effectiveEndDate` を書き換えて永続化する*: 論理従属の非永続化原則および単一集約原則に明確違反するため却下。

---

## 決定 2: 既存 `EmployeeHourlyRateRepository` の後方互換拡張と複合キー管理

- **Decision**: S02 で参照専用として作成した `EmployeeHourlyRateRepository`（および `InMemory` / `LocalStorage` 実装）をそのまま完全 CRUD 契約（`findAll`, `findByKey`, `save`, `delete`, `getStorageStatus`）へ拡張し、S02 向けの `existsByEmployeeId` / `findByEmployeeId` は既存シグネチャのまま維持する。内部格納キーは複合キー文字列 `${employeeId}::${startMonth}` とし、LocalStorage スキーマは既存の `{ version: 1, items: EmployeeHourlyRateProps[] }` をそのまま維持する。
- **Rationale**:
  - S02 と S06 が同一の永続化キー（`performanceflow:employee-hourly-rates`）を共有しつつ、既存 S02 テストや保存データとの 100% 後方互換を保てるため。
  - 複合自然キー `(employeeId, startMonth)` のため連番採番（`nextIdentity` / `lastSequence`）は不要で、構造を簡潔に保てる。
- **Alternatives considered**:
  - *S06 専用の別リポジトリを新設する*: 同一ストレージキーの二重管理となり憲法 2.1 節「操作の一元管理」に違反するため却下。

---

## 決定 3: 有効期間内工数存在時の削除保護（Option B2）のドメイン層カプセル化

- **Decision**: 削除時（`EmployeeHourlyRateService.delete`）は、既存の `MonthlyEmployeeWorkHoursRepository.findByEmployeeId(employeeId)`（S02 で実装済み）および同一社員の全単価履歴を取得し、`EmployeeHourlyRate.validateDeletable(target, sameEmployeeRates, workHoursList)` へ渡してドメイン層内で判定する。削除対象履歴の有効期間（`startMonth ≦ yearMonth ≦ effectiveEndDate`）に該当する工数が 1 件以上存在する場合は、該当する年月を明示して `RATE_USED_BY_WORK_HOURS` を送出する。
- **Rationale**:
  - `/speckit-clarify` の決定（Option B2）および更新済み `crud-matrix.md`（`S06` 行 `MonthlyEmployeeWorkHours: R(検証)`）に厳格に準拠しつつ、複数集約にまたがる削除整合ルールをドメイン層へカプセル化できる（憲法 2.1 節準拠）。
  - 単価不在の発生と既存工数の単価事後変動を入口で完全に防止できる。
- **Alternatives considered**:
  - *削除時チェックを行わず参照画面側（S12/S14/S18/S19）のみで警告表示する（Option A）*: 事後不整合が複数画面へ波及するため却下（ユーザー明示選択により Option B2 を採用）。

---

## 決定 4: UI の `YYYY-MM` 年月入力と既存 `EmployeeListQueryService` の再利用

- **Decision**:
  - `EmployeeHourlyRateForm.tsx` の `開始年月` 入力欄は `<input type="month">`（`YYYY-MM`）とし、送信時に `${value}-01` へ正規化して `EmployeeHourlyRateService.register` へ渡す（Option A）。ドメイン層・UseCase・プレイグラウンドは正本どおり `YYYY-MM-01` を厳格検証する。
  - 社員選択肢および社員フィルタの取得には、S02 で実装済みの既存 `EmployeeListQueryService` を再利用する。
- **Rationale**:
  - 月初日（`-01`）の手入力ミスを UI で構造的に防止しつつ、ドメイン契約は正本 `YYYY-MM-01` を厳守できる。
  - S04 での `PartnerListQueryService` 再利用パターンと完全に一貫する。
- **Alternatives considered**:
  - *UI も `YYYY-MM-01` テキスト入力とする（Option B）*: 入力ミスが起きやすくユーザー負担が高いため却下（ユーザー明示選択により Option A を採用）。
