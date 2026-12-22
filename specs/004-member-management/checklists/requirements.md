# Specification Quality Checklist: 要員管理 (S04)

**Purpose**: 実装計画（`/speckit-plan`）へ進む前に、機能仕様書の網羅性・一貫性・品質を検証する
**Created**: 2026-12-22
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
- [x] Edge cases are identified (空白トリム・文字数境界・同姓同名許容・ID定義域/上限・FK存在検証・登録後の所属会社ID不変〔Option C〕・単調増加採番・0件/発注先0件状態・永続化例外/破損)
- [x] Scope is clearly bounded (S04単一集約・`Partner` / `MemberMonthlyRate` / `OrderDetail` は参照専用)
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows (一覧参照・検索/絞り込み・新規登録・更新・削除)
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Constitution & SoT Alignment (PerformanceFlow 固有確認)

- [x] `.specify/memory/domain-model.md` の制約（PK `MEMnnn`、FK `所属会社ID -> 発注先.発注先ID`、UQなし、`注文明細` 相関制約 `要員.所属会社ID = 発注先ID`、削除参照先2種：`要員別月単価` / `注文明細`）を省略なく継承
- [x] `.specify/memory/ubiquitous-language.md` の公式英語シンボル（`Member`, `memberId`, `partnerId`, `memberName`, `Partner`, `partnerName`, `MemberMonthlyRate`, `OrderDetail`）に完全準拠
- [x] `.specify/memory/crud-matrix.md` の `S04` 定義（`Member` CRUD / `Partner` R / `MemberMonthlyRate`・`OrderDetail` R(検証)）に完全準拠
- [x] Mermaid 状態遷移図・Given-When-Then・Markdown リンクに構文エラーなし

## Notes

- 全20項目パス。`S01`〜`S03` で確定済みの共通仕様を踏襲し、初めて親FK（`所属会社ID`）を持つ Command 画面として新規登録時の FK 存在検証および登録後の `所属会社ID` 不変（Option C：更新は `氏名` のみとし `注文明細` 相関制約の事後破壊を構造的に防止）を明文化済み。
