# 検証手順ガイド (Quickstart): プロジェクト管理 (S01)

**Feature**: `001-project-management` | **Date**: 2026-12-20
**関連ドキュメント**: [spec.md](./spec.md) / [plan.md](./plan.md) / [data-model.md](./data-model.md) / [contracts/project-management.ts](./contracts/project-management.ts)

本ガイドは、実装完了後に `S01`（プロジェクト管理）の動作・品質ゲート・本番隔離を検証するための実行手順を定義する。

---

## 1. 前提条件

- Node.js 20+（確認済み環境: `v24.20.0` / npm `11.19.0`）
- 依存パッケージのインストール済み（`npm install`）

---

## 2. 自動検証コマンド

### 2.1 静的型チェック（`any` / 型エラーゼロ確認）

```powershell
npx tsc --noEmit
```

**期待結果**: 終了コード `0`、コンパイルエラー 0 件。

### 2.2 自動テストおよびカバレッジ計測

```powershell
npm run test:coverage
```

**期待結果**:
- 全単体テスト（`tests/unit/`）・結合テスト（`tests/integration/`）・UI テストが 100% 合格すること。
- ドメイン層・アプリケーション層の主要ビジネスロジックでステートメント／分岐カバレッジ目安 **90% 以上**を達成すること。
- 以下の検証シナリオが自動テストで担保されていること：
  1. **初回起動0件**: ストレージ空の状態で `list()` が空配列を返し、新規登録で `PJ001` が採番されること。
  2. **正本 Seed Data 検証**: `PJ001` および配下案件 `AK001`・`AK002` を投入した状態で、`PJ001` 昇順表示・新規登録（`PJ002` 採番）・`PJ001` 名称更新・`PJ001` 削除拒否（`PROJECT_HAS_RELATED_MATTERS`）・`PJ002` 削除成功が期待どおり動作すること。
  3. **単調増加採番**: `PJ002` 削除後の次の新規登録が `PJ003` となり、削除済み番号が再利用されないこと。
  4. **境界値・異常系**: 空白トリム・1文字/255文字境界・0文字/256文字エラー・重複名称（大小/全半角区別、更新時の自身除外）・ID形式違反（`PJ000`, `PJ1000`）・採番上限（`PJ999` 超過）・存在しないID操作。
  5. **部分一致検索**: `projectId` / `projectName` の部分一致絞り込み、空白トリミング、0件ヒット表示、空欄時の全件復帰。
  6. **LocalStorage 永続化・例外フォールバック**: 保存後の再ロード復元、および `localStorage` 例外発生時にクラッシュせずインメモリフォールバック＋警告通知が行われること。

### 2.3 本番ビルド検証（`file://` 単一HTML & Dev Portal 本番隔離）

```powershell
npm run build
```

**期待結果**:
- `dist/index.html` が単一ファイルとして生成されること（`vite-plugin-singlefile` により外部 JS/CSS チャンクがインライン化されていること）。
- `dist/index.html` 内に `src/dev/` 固有のデバッグシンボル（Dev Portal / プレイグラウンド / シード投入デバッグUI）が混入していないこと。

---

## 3. 開発ポータル（Dev Portal）による手動確認（任意）

```powershell
npm run dev
```

1. ローカル開発サーバー（`http://localhost:5173/`）を開き、Dev Portal から `001-project-management`（実画面 `ProjectForm` およびプレイグラウンド）へアクセスできることを確認する。
2. プレイグラウンドで以下を確認する：
   - JSON 引数を入力して `register` / `update` / `delete` / `list` を単体実行し、戻り値・リポジトリ状態・`LocalStorage` 保存内容を観測できること。
   - 「シードデータ投入」ボタンで正本 Seed Data（`PJ001` + 案件 `AK001`/`AK002`）を投入し、「LocalStorage クリア」ボタンで 0 件へリセットできること。
