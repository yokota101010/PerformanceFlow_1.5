# 技術調査・設計決定記録 (Research): 社員管理 (S02)

**Feature**: `002-employee-management` | **Date**: 2026-12-20

本機能（`S02`）は `S01` で構築済みの共通プロジェクト基盤（React 19 + TypeScript strict + Vite + `vite-plugin-singlefile` + Vitest + `RepositoryRegistry` + `src/dev/` 隔離）をそのまま再利用しつつ、`S02` 固有の2テーブル参照整合性チェックおよび本番共通ナビゲーション構成について以下を確定する。

---

## Decision 1: 2参照先テーブルに対する削除可否検証のカプセル化

- **Decision**:
  - `Employee.validateDeletable(references: { hasHourlyRates: boolean; hasWorkHours: boolean }, employeeId: string): void` を `Employee` ドメインクラスに定義する。
  - 両方 `true` の場合は「社員時間単価・月別案件社員工数」、片方のみ `true` の場合は該当する1つのみを列挙したエラーメッセージで `EmployeeDomainError(EMPLOYEE_ERROR_CODES.EMPLOYEE_HAS_RELATED_RECORDS, ...)` を送出する。
  - アプリケーションサービス（`EmployeeManagementService.delete`）は `EmployeeHourlyRateRepository.existsByEmployeeId` と `MonthlyEmployeeWorkHoursRepository.existsByEmployeeId` を並列参照し、その結果を `Employee.validateDeletable` へ渡す調整役のみを担う。
- **Rationale**: Clarifications Q1 の「該当する参照先をすべて明示する」要件と、憲法 2.1・2.2 節の「複数集約にまたがるルールもアプリケーションサービスへ直書きせずドメイン層へカプセル化する」原則を両立できるため。
- **Alternatives considered**:
  - 先に検知した1テーブルのみフェイルファストで拒否: 利用者が片方を消した後に再度もう一方のエラーに遭遇するため却下（Q1 で Option A 選択済み）。

---

## Decision 2: 本番共通上部ナビゲーションバーの設計（`src/App.tsx`）

- **Decision**:
  - `src/App.tsx` に本番共通の上部ナビゲーションバー（`S01: プロジェクト管理` / `S02: 社員管理` の画面切替、初回表示は `S01`）を React State ベースで実装する。
  - 将来の `S03`〜`S19` 追加時は画面定義配列へ1エントリ追加するだけで自然に拡張できる構成とする。
  - 開発モード（`import.meta.env.DEV`）時は引き続き `DevPortalApp` を表示し、Dev Portal 側にも `S02 実画面 (EmployeeForm)` と `002-employee-management プレイグラウンド` への導線を追加する。
- **Rationale**: Clarifications Q2 の決定および憲法 1.2 節の「`BrowserRouter` 禁止（`file://` 直接起動対応）」を満たす最もシンプルで拡張性の高い構成であるため。
- **Alternatives considered**:
  - 初回ホームメニュー画面を挟む構成: 起動直後に業務画面を操作したい Q2 Option A の方針と異なるため却下。

---

## Decision 3: `Employee` 永続化スキーマと `RepositoryRegistry` の拡張

- **Decision**:
  - `STORAGE_KEYS` に `EMPLOYEES: 'performanceflow:employees'`、`EMPLOYEE_HOURLY_RATES: 'performanceflow:employee-hourly-rates'`、`MONTHLY_EMPLOYEE_WORK_HOURS: 'performanceflow:monthly-employee-work-hours'` を追加する。
  - `LocalStorageEmployeeRepository` は `LocalStorageProjectRepository` と同じパターン（単一キー `{ version: 1, lastSequence, items }` アトミック保存・本番初回0件・単調増加採番・削除時カウンタ不変・アクセス例外および破損JSON時のインメモリフォールバック＆警告状態保持）を採用する。
  - `RepositoryRegistry` に `getEmployeeRepository()`・`getEmployeeHourlyRateRepository()`・`getMonthlyEmployeeWorkHoursRepository()`・`getProjectStorageStatus()`（既存 `getStorageStatus()` は後方互換維持）・`getEmployeeStorageStatus()`・`seedEmployees(...)`・`getEmployeeLastSequence()` を追加し、他箇所でのリポジトリ直接 `new` を引き続き完全禁止とする。
- **Rationale**: `S01` と完全に一貫した永続化・フォールバック・テスト切替規約を全画面で揃えることで、保守性とテスト容易性を最大化できるため。
- **Alternatives considered**:
  - `Employee` 専用の新レジストリクラスを新設: 憲法 3.2 節の「`RepositoryRegistry.ts` で一元管理する」方針に反するため却下。
