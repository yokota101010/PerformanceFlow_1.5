# Phase 1 検証・クイックスタートガイド: 四半期区分マスタ管理 (S05)

**Feature**: `005-quarter-management` (`S05` 四半期区分マスタ管理) | **Date**: 2026-12-22

本ガイドは、S05 の実装完了後に自動テスト・静的検証・本番ビルド・Dev Portal 手動確認を行うための手順をまとめる。詳細な仕様は [spec.md](./spec.md)、型契約は [contracts/quarter-management.ts](./contracts/quarter-management.ts)、データ設計は [data-model.md](./data-model.md) を参照すること。

---

## 1. 前提条件

- Node.js `v24.x` / npm `11.x` が利用可能であること
- リポジトリルートにて `npm install` が完了していること

---

## 2. 自動検証コマンド

### 2.1 型チェック（strict モード・エラー 0 件）

```powershell
npx tsc --noEmit
```

### 2.2 全自動テストおよびカバレッジ計測

```powershell
npm run test:coverage
```

**期待結果**:
- 既存の `S01`〜`S04` 全テスト（159 件）を含め、S05 新規テストがすべて合格すること。
- S05 のドメイン層（`Quarter.ts` / `QuarterErrors.ts`）およびアプリケーション層（`QuarterManagementService.ts` / `QuarterListQueryService.ts`）の主要ビジネスロジック網羅率が 90% 以上であること。

### 2.3 本番単一 HTML ビルドと開発資産隔離チェック

```powershell
npm run build
```

**期待結果**:
- `dist/index.html` 単一ファイルのみが出力されること（`file://` 直接起動対応）。
- `dist/index.html` 内に `src/dev/`（Dev Portal / プレイグラウンド）の文字列が混入していないこと。

---

## 3. 主要検証シナリオ（SC-001〜SC-005 準拠）

1. **本番初回自動初期投入（Option B）**:
   - LocalStorage に `performanceflow:quarters` キーが存在しない状態で `S05` を開くと、標準 4 件（`1Q`〜`4Q`）が昇順で自動初期投入・保存・表示されること。
2. **部分一致リアルタイム検索**:
   - 検索欄に「`下期`」「`3Q`」「`10月`」を入力すると該当行のみ昇順表示され、大文字・小文字・全角・半角を区別すること（`3q` は 0 件）。
3. **新規登録・PK 重複禁止・整合性制約（Option A）**:
   - 既存の `1Q` を再登録しようとすると PK 重複エラーで拒否されること。
   - `1Q`/`2Q` に `下期`、`3Q`/`4Q` に `上期` を指定した場合は整合性エラー（`HALF_YEAR_MISMATCH`）で拒否されること。
   - 定義域外コード（`5Q` 等）・不正な期区分・空文字/256 文字以上の期間がエラー拒否されること。
4. **更新・PK 不変・整合性制約**:
   - `1Q` の `期間` を更新しても `quarterCode` が維持されること。
   - `1Q` の `期区分` を `下期` へ変更しようとすると整合性エラーで拒否されること。
5. **削除確認・削除後再登録・全件削除後の空状態保持**:
   - `4Q` を確認ステップを経て削除でき、削除後に `4Q` を再登録できること。
   - 全 4 件を削除した後に再読み込みしても 0 件が維持され、勝手に再投入されないこと。
6. **本番共通ナビゲーションと永続化復元**:
   - 上部ナビゲーションバーから `S01` / `S02` / `S03` / `S04` / `S05` を切り替えられること（初回表示 `S01`）。

---

## 4. Dev Portal 起動（ユーザー手動確認用）

```powershell
npm run dev
```

ブラウザで `http://localhost:5173/` を開き、「S05 プレイグラウンド」「S05 実画面」「本番ナビゲーション確認」の各ビューで上記シナリオを確認する。

---

## 5. 実測検証サマリー（2026-12-22 実施）

- **型チェック (`npx tsc --noEmit`)**: 終了コード 0（エラー 0 件）
- **静的規約チェック**: `any` / `@ts-ignore` 0 件、`RepositoryRegistry.ts` 以外でのリポジトリ直接 `new` 0 件
- **自動テスト (`npm run test:coverage`)**: **26 ファイル / 198 テスト全合格**（Domain 層 100%、Application 層 100%、`QuarterForm.tsx` 96.42%、`AppShell.tsx` 100%、プロジェクト全体 Stmts 90.56% / Funcs 94.18%）
- **本番ビルド (`npm run build`)**: `dist/index.html`（`319.63 kB`）単一ファイルのみ出力、`src/dev/` 混入 0 件
