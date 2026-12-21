# 技術調査・設計決定記録 (Research): 発注先管理 (S03)

**Feature**: `003-partner-management` | **Date**: 2026-12-21

本機能（`S03`）は `S01`・`S02` で確立済みの共通基盤（React 19 + TypeScript strict + Vite + `vite-plugin-singlefile` + Vitest + `RepositoryRegistry` + `AppShell` + `src/dev/` 隔離）をそのまま再利用し、`S03` 固有の UQ1 一意制約と2参照先（`Member`・`Order`）整合性検証を統合する。

---

## Decision 1: UQ1 一意制約と 2 参照先削除検証のドメイン層カプセル化

- **Decision**:
  - `Partner` ドメインクラスに以下の両方をカプセル化する：
    1. `Partner.validateUniqueName(candidateName, existingPartners, excludePartnerId?)`（前後空白トリム後の完全一致・英字大小/全半角区別、更新時は自身除外、`DUPLICATE_PARTNER_NAME` 送出）
    2. `Partner.validateDeletable({ hasMembers, hasOrders }, partnerId)`（該当する参照先名称 `要員`・`発注` をすべて明示して `PARTNER_HAS_RELATED_RECORDS` 送出）
  - `PartnerManagementService` は `RepositoryRegistry` 経由で `PartnerRepository`・`MemberRepository`・`OrderRepository` から必要なデータを取得してドメイン側へ渡す調整役のみを担う。
- **Rationale**: `S01`（UQ1）と `S02`（2参照先全明示エラー）の実績あるパターンをそのまま統合でき、憲法 2.1・2.2 節のドメインカプセル化原則を完全に満たすため。
- **Alternatives considered**:
  - サービス層で直接 `if` 分岐してエラーメッセージを構築する方式: 憲法 2.2 節違反のため却下。

---

## Decision 2: `MemberRepository` / `OrderRepository` の参照専用最小契約と `S04`・`S10` への拡張性

- **Decision**:
  - `S03` 時点では参照専用メソッド（`existsByPartnerId(partnerId)`・`findByPartnerId(partnerId)`）のみを持つ `MemberRepository` および `OrderRepository` を定義し、`InMemory` / `LocalStorage` 実装を `RepositoryRegistry` へ登録する。
  - ストレージキーは `STORAGE_KEYS` に `PARTNERS: 'performanceflow:partners'`、`MEMBERS: 'performanceflow:members'`、`ORDERS: 'performanceflow:orders'` を定義する。
  - 将来の `S04`（要員管理）および `S10`（発注管理）では、これら同一リポジトリインターフェースおよびストレージキーをそのまま書き込み対応へ拡張できる構造とする。
- **Rationale**: 単一集約原則（`S03` からの別集約書き込み禁止）を型レベルで強制しつつ、次フェーズ（`S04`・`S10`）でのリファクタリングを最小化できるため。
- **Alternatives considered**:
  - `S03` 時点で `Member` の CRUD メソッドまで先行実装: 憲法 4.1 節および YAGNI の観点で `S04` スコープ侵害となるため却下。

---

## Decision 3: `AppShell`（本番上部ナビゲーション）および Dev Portal への統合

- **Decision**:
  - `src/infrastructure/ui/AppShell.tsx` の `SCREENS` 定義へ `{ id: 'S03', label: 'S03: 発注先管理' }` を追加し、初回表示は引き続き `S01` とする。
  - `src/dev/DevPortalApp.tsx` に `S03 実画面` と `S03 プレイグラウンド`（`PartnerManagementPlayground.tsx`：発注先系3テーブル正本 Seed Data 投入・クリア・JSON 実行・LocalStorage 観測）を追加する。
- **Rationale**: `S02` で確立した `AppShell` 分離構造により、`AppNavigation.test.tsx` での自動テストと `import.meta.env.DEV` による本番ビルド隔離をそのまま維持できるため。
- **Alternatives considered**:
  - 個別画面ごとにルーティングを再実装: 保守コストが増えるため却下。
