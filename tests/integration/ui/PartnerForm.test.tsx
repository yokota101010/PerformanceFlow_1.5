import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { PartnerForm } from '../../../src/infrastructure/ui/PartnerForm';
import { SEED_MEMBERS, SEED_ORDERS, SEED_PARTNERS } from '../../fixtures/seedData';

describe('PartnerForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧表示・部分一致検索・新規登録・重複エラー・警告表示', () => {
    it('初期0件の状態で空メッセージを表示し、新規登録すると BP001 が一覧に追加される', async () => {
      const user = userEvent.setup();
      render(<PartnerForm />);

      expect(await screen.findByText('登録された発注先がありません。')).toBeInTheDocument();

      await user.type(screen.getByLabelText('新規発注先名'), 'Ａソフトウェア');
      await user.click(screen.getByRole('button', { name: '登録' }));

      expect(await screen.findByText('BP001')).toBeInTheDocument();
      expect(screen.getByText('Ａソフトウェア')).toBeInTheDocument();
    });

    it('正本 Seed Data 存在時に重複エラー・新規登録（BP003）・リアルタイム部分一致検索を確認できる', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS, SEED_MEMBERS, SEED_ORDERS);
      const user = userEvent.setup();
      render(<PartnerForm />);

      expect(await screen.findByText('BP001')).toBeInTheDocument();
      expect(screen.getByText('BP002')).toBeInTheDocument();

      // 重複エラー
      const nameInput = screen.getByLabelText('新規発注先名');
      await user.type(nameInput, 'Ａソフトウェア');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 正常登録 -> BP003
      await user.clear(nameInput);
      await user.type(nameInput, 'Ｃシステムズ');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByText('BP003')).toBeInTheDocument();

      // 部分一致検索（名称）
      const searchInput = screen.getByLabelText('検索（発注先ID・発注先名）');
      await user.type(searchInput, 'エンジニア');
      await waitFor(() => {
        expect(screen.queryByText('BP001')).not.toBeInTheDocument();
      });
      expect(screen.getByText('BP002')).toBeInTheDocument();

      // 検索0件
      await user.clear(searchInput);
      await user.type(searchInput, '存在しない会社');
      expect(await screen.findByText('該当する発注先がありません。')).toBeInTheDocument();

      // 空欄で全件復帰
      await user.clear(searchInput);
      expect(await screen.findByText('BP001')).toBeInTheDocument();
      expect(screen.getByText('BP003')).toBeInTheDocument();
    });

    it('LocalStorage フォールバック発生時に警告バナーを表示する', async () => {
      const brokenStorage: Storage = {
        length: 0,
        clear: vi.fn(),
        key: vi.fn(() => null),
        getItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError');
        }),
        removeItem: vi.fn(),
      };
      RepositoryRegistry.useLocalStorage(brokenStorage);

      render(<PartnerForm />);

      expect(await screen.findByText(/一時的にメモリ保持モードで動作しています/)).toBeInTheDocument();
    });
  });

  describe('US2: 発注先名の編集・更新・キャンセル', () => {
    it('既存発注先を編集してキャンセル・重複エラー・正常更新ができる', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS);
      const user = userEvent.setup();
      render(<PartnerForm />);

      expect(await screen.findByText('BP001')).toBeInTheDocument();

      // キャンセル
      await user.click(screen.getAllByRole('button', { name: '編集' })[0]!);
      const editInput = screen.getByLabelText('BP001 の発注先名を編集');
      await user.clear(editInput);
      await user.type(editInput, 'キャンセル会社');
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.getByText('Ａソフトウェア')).toBeInTheDocument();

      // 重複エラー
      await user.click(screen.getAllByRole('button', { name: '編集' })[0]!);
      const editInput2 = screen.getByLabelText('BP001 の発注先名を編集');
      await user.clear(editInput2);
      await user.type(editInput2, 'Ｂエンジニアリング');
      await user.click(screen.getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 正常更新
      await user.clear(editInput2);
      await user.type(editInput2, '株式会社Ａソフトウェア');
      await user.click(screen.getByRole('button', { name: '保存' }));
      expect(await screen.findByText('株式会社Ａソフトウェア')).toBeInTheDocument();
    });
  });

  describe('US3: 参照整合性チェック付き削除と確認ステップ', () => {
    it('削除確認キャンセル・両方参照あり（BP001）の双方明示拒否・未使用発注先（BP003）の削除成功ができる', async () => {
      RepositoryRegistry.seedPartners(
        [...SEED_PARTNERS, { partnerId: 'BP003', partnerName: '未使用発注先' }],
        SEED_MEMBERS,
        SEED_ORDERS,
      );
      const user = userEvent.setup();
      render(<PartnerForm />);

      expect(await screen.findByText('BP003')).toBeInTheDocument();

      // 確認キャンセル
      await user.click(screen.getAllByRole('button', { name: '削除' })[0]!);
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // BP001 削除確定 -> 要員・発注の双方明示拒否
      await user.click(screen.getAllByRole('button', { name: '削除' })[0]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('要員');
      expect(alert).toHaveTextContent('発注');
      expect(screen.getByText('BP001')).toBeInTheDocument();

      // BP003 削除確定 -> 成功して一覧から消える
      await user.click(screen.getAllByRole('button', { name: '削除' })[2]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      await waitFor(() => {
        expect(screen.queryByText('BP003')).not.toBeInTheDocument();
      });
    });
  });
});
