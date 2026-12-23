# Specification Quality Checklist: 社員時間単価管理 (S06)

**Purpose**: 実装計画（`/speckit-plan`）へ進む前に、機能仕様書の網羅性・一貫性・品質を検証する
**Created**: 2026-12-23
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs) — ※憲法8.2必須のユビキタス言語表を除き、要件・受入基準・成功基準は技術非依存で記述
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No `[NEEDS CLARIFICATION]` markers remain
- [x] Requirements are testable and unambiguous (FR-001〜FR-010)
- [x] Success criteria are measurable (SC-001〜SC-005)
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined (Given-When-Then, P1〜P3)
- [x] Edge cases are identified (うるう年・年跨ぎ前日算出・フィルタ時の算出正確性・`YYYY-MM-01` 境界・単価正の整数境界・複合PK重複/再登録・論理従属非永続化・社員0件/履歴0件状態・永続化例外/破損)
- [x] Scope is clearly bounded (S06単一集約・`Employee` および `MonthlyEmployeeWorkHours` は参照専用)
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows (一覧参照/終了日算出・検索/社員フィルタ・新規登録・単価更新・削除)
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Constitution & SoT Alignment (PerformanceFlow 固有確認)

- [x] `.specify/memory/domain-model.md` の制約（複合PK `社員ID`+`開始年月`、FK `社員.社員ID`、`YYYY-MM-01` 形式、論理従属 `終了年月日` 導出式）を省略なく継承
- [x] `.specify/memory/ubiquitous-language.md` の公式英語シンボル（`EmployeeHourlyRate`, `employeeId`, `startMonth`, `effectiveEndDate`, `hourlyRate`, `Employee`, `employeeName`）に完全準拠
- [x] `.specify/memory/crud-matrix.md` の `S06` 定義（`EmployeeHourlyRate` CRUD / `Employee` R / `MonthlyEmployeeWorkHours` R(検証)）に完全準拠
- [x] Mermaid 状態遷移図・Given-When-Then・Markdown リンクに構文エラーなし

## Notes

- 全20項目パス。本プロジェクト初の複合主キー `(employeeId, startMonth)` および初の論理従属属性 `終了年月日`（`effectiveEndDate`：永続化禁止・参照時オンデマンド算出）を正本定義どおりに明文化し、`/speckit-clarify` にて UI 年月入力 `YYYY-MM` 自動正規化（Option A）・単価 1 円以上正整数（Option A）・有効期間内工数存在時の削除拒否（Option B2・`crud-matrix.md` 同期済み）を確定済み。
