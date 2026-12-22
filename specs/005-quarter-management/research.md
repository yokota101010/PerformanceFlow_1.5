# Phase 0 技術決定・リサーチ記録: 四半期区分マスタ管理 (S05)

**Feature**: `005-quarter-management` (`S05` 四半期区分マスタ管理) | **Date**: 2026-12-22

本ドキュメントは、S05（四半期区分マスタ管理）の実装計画における主要な設計判断・根拠・却下した代替案を記録する。

---

## 決定 1: 自然キー（`1Q`〜`4Q`）マスタとしてのリポジトリ契約と採番省略

- **Decision**: `Quarter` の主キー `quarterCode` は `'1Q' | '2Q' | '3Q' | '4Q'` の自然キーであるため、`QuarterRepository` には自動採番メソッド（`nextIdentity`）および連番カウンタ（`lastSequence`）を設けず、`findAll` / `findById` / `save` / `delete` の 4 操作のみとする。LocalStorage 保存ペイロードも `{ version: 1, items: QuarterProps[] }` とする。
- **Rationale**:
  - S01〜S04 のようなサロゲート連番ID（`PJnnn` 等）とは異なり、業務的に固定された自然キーであり、削除された区分（例：`4Q`）を再登録できる必要があるため。
  - 不要な `lastSequence` を排除することでデータ構造と永続化ロジックを簡潔に保てる。
- **Alternatives considered**:
  - *S01〜S04 と揃えて未使用の `lastSequence: 0` を持たせる*: 意味のないダミー状態を増やし保守性を下げるため却下。

---

## 決定 2: 本番初回自動初期投入（Option B）と明示的全件削除後の空状態保持

- **Decision**:
  - 標準 4 件（`1Q`〜`4Q`）の定数 `DEFAULT_QUARTERS` をドメイン層（`src/domain/models/Quarter.ts`）に定義する。
  - 本番用 `LocalStorageQuarterRepository` は、初期化時に `storage.getItem(STORAGE_KEYS.QUARTERS)` が `null`（キー未存在＝本番初回起動）である場合のみ `DEFAULT_QUARTERS` 4 件をロードして即座に永続化する。
  - すでに `{ version: 1, items: [] }` が保存されている場合（ユーザーが明示的に全件削除した状態）は、そのまま 0 件として復元し、無断で再投入しない。
  - テスト用 `InMemoryQuarterRepository` はテストの独立性・制御性を高めるため 0 件開始とし、初期データが必要なテストは `RepositoryRegistry.seedQuarters(SEED_QUARTERS)` で明示投入する。
- **Rationale**:
  - ドメイン層に `DEFAULT_QUARTERS` を配置することで、本番用インフラ層が `tests/` 配下に依存することなく正本定義と一致する標準マスタを初期投入できる（憲法 1.1・5.1 準拠）。
  - 「キー未存在（初回起動）」と「空配列保存済み（明示的全件削除）」を明確に区別することで、初回利便性とユーザー削除意図の尊重を両立できる。
- **Alternatives considered**:
  - *`items.length === 0` のたびに自動で 4 件を再投入する*: ユーザーが全件削除してもリロードで復活してしまい、FR-009 に違反するため却下。
  - *`InMemoryQuarterRepository` も常に 4 件初期投入する*: 0 件時の空状態テストや新規登録単体テストのたびに毎回 `clear()` が必要になり、他リポジトリとのテスト前提も崩れるため却下。

---

## 決定 3: `四半期区分` と `期区分` の整合性制約（Option A）のドメイン層カプセル化

- **Decision**: `Quarter` ドメインクラスに `QUARTER_HALF_YEAR_MAP`（`1Q`/`2Q` → `上期`、`3Q`/`4Q` → `下期`）を定義し、`Quarter.create` および `quarter.withDetails` 内で定義域チェック（`INVALID_QUARTER_CODE` / `INVALID_HALF_YEAR_TYPE`）と整合性チェック（`HALF_YEAR_MISMATCH`）を強制する。
- **Rationale**:
  - `/speckit-clarify` の決定（Option A）および憲法 2.1 節（ドメインロジックのカプセル化原則）に厳格に準拠するため。
  - 新規登録・更新のいずれの経路からでも矛盾した `Quarter` インスタンスの生成を不可能にできる。
- **Alternatives considered**:
  - *UI 側で `quarterCode` から `halfYearType` を自動固定してドメイン検証を省く*: Dev Portal JSON 実行や直接 UseCase 呼び出し時に不正な組み合わせが通過してしまうため却下（UI では選択連動で入力補助しつつ、ドメイン層でも必ず検証する）。

---

## 決定 4: PK 重複検証のドメイン層カプセル化

- **Decision**: 新規登録時の主キー重複検証は、`QuarterManagementService.register` が `QuarterRepository.findById(quarterCode)` の結果を `Quarter.validateNotDuplicate(quarterCode, existing)` へ渡してドメイン層内で検証・例外送出（`QUARTER_ERROR_CODES.DUPLICATE_QUARTER_CODE`）を行う。
- **Rationale**:
  - 憲法 2.1 節に従い、重複判定・エラー生成をアプリケーション層に散らさず `Quarter` ドメインクラスへ一元化するため。
- **Alternatives considered**:
  - *`QuarterManagementService` 内で直接 `if (existing) throw ...` を記述する*: ドメイン単体テストでの検証対象から漏れ、一貫性を損なうため却下。
