import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { QuarterForm } from '../../../src/infrastructure/ui/QuarterForm';
import { SEED_QUARTERS } from '../../fixtures/seedData';

describe('QuarterForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧表示・部分一致検索・新規登録・全4件登録済み案内・警告表示', () => {
    it('空状態から新規登録でき、四半期区分選択に連動した期区分で登録・一覧表示される', async () => {
      const user = userEvent.setup();
      render(<QuarterForm />);

      expect(await screen.findByText('登録された四半期区分がありません。')).toBeInTheDocument();

      // 3Q を選択すると期区分が自動的に「下期」へ連動する
      await user.selectOptions(screen.getByLabelText('四半期区分'), '3Q');
      expect(screen.getByLabelText('期区分')).toHaveValue('下期');
      await user.type(screen.getByLabelText('期間'), 'YYYY年10月〜12月');
      await user.click(screen.getByRole('button', { name: '登録' }));

      const row = (await screen.findByText('3Q')).closest('tr');
      expect(row).not.toBeNull();
      expect(within(row!).getByText('下期')).toBeInTheDocument();
      expect(within(row!).getByText('YYYY年10月〜12月')).toBeInTheDocument();
    });

    it('正本4件存在時に全4件登録済み案内・リアルタイム検索・重複エラー・整合性エラーを確認できる', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS);
      const user = userEvent.setup();
      render(<QuarterForm />);

      expect(await screen.findByText('1Q')).toBeInTheDocument();
      expect(screen.getByText('4Q')).toBeInTheDocument();
      expect(
        screen.getByText(/すべての四半期区分（1Q〜4Q）が登録済みです/),
      ).toBeInTheDocument();

      // 重複登録試行（1Q）
      await user.type(screen.getByLabelText('期間'), '重複期間');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 整合性違反（1Q + 下期）
      await user.selectOptions(screen.getByLabelText('期区分'), '下期');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('上期');

      // 検索欄リアルタイム絞り込み
      const searchInput = screen.getByLabelText('検索（四半期区分・期区分・期間）');
      await user.type(searchInput, '下期');
      expect(await screen.findByText('3Q')).toBeInTheDocument();
      expect(screen.getByText('4Q')).toBeInTheDocument();
      expect(screen.queryByText('1Q')).not.toBeInTheDocument();

      await user.clear(searchInput);
      await user.type(searchInput, '存在しない期間');
      expect(await screen.findByText('該当する四半期区分がありません。')).toBeInTheDocument();
    });

    it('ストレージフォールバック状態時は警告バナーを表示する', async () => {
      const brokenStorage: Storage = {
        length: 0,
        clear: vi.fn(),
        getItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
        key: vi.fn(() => null),
        removeItem: vi.fn(),
        setItem: vi.fn(),
      };
      RepositoryRegistry.useLocalStorage(brokenStorage);

      render(<QuarterForm />);
      expect(await screen.findByRole('status')).toHaveTextContent('メモリ保持モード');
    });
  });

  describe('US2: 期区分・期間の編集・更新・キャンセル', () => {
    it('既存四半期区分を編集してキャンセル・整合性エラー・空文字エラー・正常更新ができる', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS);
      const user = userEvent.setup();
      render(<QuarterForm />);

      const row = (await screen.findByText('1Q')).closest('tr');
      expect(row).not.toBeNull();

      // 編集→キャンセル
      await user.click(within(row!).getByRole('button', { name: '編集' }));
      const labelInput = screen.getByLabelText('1Q の期間を編集');
      await user.clear(labelInput);
      await user.type(labelInput, '仮変更');
      await user.click(within(row!).getByRole('button', { name: 'キャンセル' }));
      expect(screen.getByText(SEED_QUARTERS[0]!.periodLabel)).toBeInTheDocument();

      // 整合性エラー（1Q に 下期）
      await user.click(within(row!).getByRole('button', { name: '編集' }));
      await user.selectOptions(screen.getByLabelText('1Q の期区分を編集'), '下期');
      await user.click(within(row!).getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('上期');

      // 期区分を上期へ戻し空文字エラー確認
      await user.selectOptions(screen.getByLabelText('1Q の期区分を編集'), '上期');
      const labelInput2 = screen.getByLabelText('1Q の期間を編集');
      await user.clear(labelInput2);
      await user.click(within(row!).getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('期間を入力してください');

      // 正常更新
      await user.type(labelInput2, 'YYYY年4月〜6月（第1四半期）');
      await user.click(within(row!).getByRole('button', { name: '保存' }));
      expect(await screen.findByText('YYYY年4月〜6月（第1四半期）')).toBeInTheDocument();
    });
  });

  describe('US3: 確認ステップ付き削除および削除後の再登録', () => {
    it('削除確認キャンセル・4Q削除成功・削除後の4Q再登録ができる', async () => {
      RepositoryRegistry.seedQuarters(SEED_QUARTERS);
      const user = userEvent.setup();
      render(<QuarterForm />);

      const q4Row = (await screen.findByText('4Q')).closest('tr');
      await user.click(within(q4Row!).getByRole('button', { name: '削除' }));
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // 削除確定
      await user.click(within(q4Row!).getByRole('button', { name: '削除' }));
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      expect(await screen.findByText(/四半期区分 4Q を削除しました/)).toBeInTheDocument();
      expect(screen.queryByText('4Q')).not.toBeInTheDocument();

      // 削除した 4Q を再登録
      await user.selectOptions(screen.getByLabelText('四半期区分'), '4Q');
      await user.type(screen.getByLabelText('期間'), '再登録4Q期間');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByText('再登録4Q期間')).toBeInTheDocument();
    });
  });
});
