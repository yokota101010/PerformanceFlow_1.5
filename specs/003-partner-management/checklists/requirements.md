# Specification Quality Checklist: 発注先管理 (S03)

**Purpose**: 実装計画（`/speckit-plan`）へ進む前に、機能仕様書の網羅性・一貫性・品質を検証する
**Created**: 2026-12-21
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
- [x] Edge cases are identified (空白トリム・文字数境界・UQ1大小/全半角区別・ID定義域/上限・単調増加採番・0件状態・永続化例外/破損)
- [x] Scope is clearly bounded (S03単一集約・`Member` / `Order` は参照整合チェックのみ)
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows (一覧参照・検索・新規登録・更新・削除)
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Constitution & SoT Alignment (PerformanceFlow 固有確認)

- [x] `.specify/memory/domain-model.md` の制約（PK `BPnnn`、UQ1 `発注先名`、FK参照2種：`要員.所属会社ID` / `発注.発注先ID`）を省略なく継承
- [x] `.specify/memory/ubiquitous-language.md` の公式英語シンボル（`Partner`, `partnerId`, `partnerName`, `Member`, `Order`）に完全準拠
- [x] `.specify/memory/crud-matrix.md` の `S03` 定義（`Partner` CRUD / `Member`・`Order` R(検証)）に完全準拠
- [x] Mermaid 状態遷移図・Given-When-Then・Markdown リンクに構文エラーなし

## Notes

- 全20項目パス。`S01`（UQ1一意制約）および `S02`（2参照先すべての明示削除検証・本番上部ナビゲーション）で確定済みの設計ルールをすべて踏襲済み。
