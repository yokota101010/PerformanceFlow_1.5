import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { ProjectForm } from '../../../src/infrastructure/ui/ProjectForm';
import { SEED_MATTERS, SEED_PROJECTS } from '../../fixtures/seedData';

describe('ProjectForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧表示・部分一致検索・新規登録・警告表示', () => {
    it('初期0件の状態で空メッセージを表示し、新規登録すると PJ001 が一覧に追加される', async () => {
      const user = userEvent.setup();
      render(<ProjectForm />);

      expect(await screen.findByText('登録されたプロジェクトがありません。')).toBeInTheDocument();

      const nameInput = screen.getByLabelText('新規プロジェクト名');
      await user.type(nameInput, '全社データ分析基盤構築プロジェクト');
      await user.click(screen.getByRole('button', { name: '登録' }));

      expect(await screen.findByText('PJ001')).toBeInTheDocument();
      expect(screen.getByText('全社データ分析基盤構築プロジェクト')).toBeInTheDocument();
    });

    it('正本 Seed Data 存在時に一覧表示・新規登録（PJ002）・リアルタイム部分一致検索・重複エラー表示ができる', async () => {
      RepositoryRegistry.seed(SEED_PROJECTS, SEED_MATTERS);
      const user = userEvent.setup();
      render(<ProjectForm />);

      expect(await screen.findByText('PJ001')).toBeInTheDocument();
      expect(screen.getByText('次世代基幹システム刷新プロジェクト')).toBeInTheDocument();

      // 重複登録エラー
      const nameInput = screen.getByLabelText('新規プロジェクト名');
      await user.type(nameInput, '次世代基幹システム刷新プロジェクト');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 正常登録 -> PJ002
      await user.clear(nameInput);
      await user.type(nameInput, '全社データ分析基盤構築プロジェクト');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByText('PJ002')).toBeInTheDocument();

      // 部分一致検索（名称）
      const searchInput = screen.getByLabelText('検索（プロジェクトID・プロジェクト名）');
      await user.type(searchInput, 'データ分析');
      await waitFor(() => {
        expect(screen.queryByText('PJ001')).not.toBeInTheDocument();
      });
      expect(screen.getByText('PJ002')).toBeInTheDocument();

      // 該当0件表示
      await user.clear(searchInput);
      await user.type(searchInput, '存在しないプロジェクト');
      expect(await screen.findByText('該当するプロジェクトがありません。')).toBeInTheDocument();

      // 検索解除で全件復帰
      await user.clear(searchInput);
      expect(await screen.findByText('PJ001')).toBeInTheDocument();
      expect(screen.getByText('PJ002')).toBeInTheDocument();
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

      render(<ProjectForm />);

      expect(await screen.findByText(/一時的にメモリ保持モードで動作しています/)).toBeInTheDocument();
    });
  });

  describe('US2: プロジェクト名の編集・更新・キャンセル', () => {
    it('既存プロジェクトを編集して更新・キャンセル・重複エラー時の状態維持ができる', async () => {
      RepositoryRegistry.seed(
        [...SEED_PROJECTS, { projectId: 'PJ002', projectName: '全社データ分析基盤構築プロジェクト' }],
        SEED_MATTERS,
      );
      const user = userEvent.setup();
      render(<ProjectForm />);

      expect(await screen.findByText('PJ001')).toBeInTheDocument();

      // 編集開始してキャンセル
      const editButtons = screen.getAllByRole('button', { name: '編集' });
      await user.click(editButtons[0]!);
      const editInput = screen.getByLabelText('PJ001 のプロジェクト名を編集');
      await user.clear(editInput);
      await user.type(editInput, 'キャンセルする名称');
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.getByText('次世代基幹システム刷新プロジェクト')).toBeInTheDocument();

      // 重複名称へ更新を試みてエラー
      await user.click(screen.getAllByRole('button', { name: '編集' })[0]!);
      const editInput2 = screen.getByLabelText('PJ001 のプロジェクト名を編集');
      await user.clear(editInput2);
      await user.type(editInput2, '全社データ分析基盤構築プロジェクト');
      await user.click(screen.getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 正常名称へ更新
      await user.clear(editInput2);
      await user.type(editInput2, '次世代基幹システム刷新プロジェクト（第2期）');
      await user.click(screen.getByRole('button', { name: '保存' }));
      expect(
        await screen.findByText('次世代基幹システム刷新プロジェクト（第2期）'),
      ).toBeInTheDocument();
    });
  });

  describe('US3: 参照整合性チェック付き削除と確認ステップ', () => {
    it('削除確認のキャンセル・配下案件あり（PJ001）の削除拒否・案件なし（PJ002）の削除成功ができる', async () => {
      RepositoryRegistry.seed(
        [...SEED_PROJECTS, { projectId: 'PJ002', projectName: '削除対象プロジェクト' }],
        SEED_MATTERS,
      );
      const user = userEvent.setup();
      render(<ProjectForm />);

      expect(await screen.findByText('PJ001')).toBeInTheDocument();

      // PJ001 削除確認 -> キャンセル
      const deleteButtons = screen.getAllByRole('button', { name: '削除' });
      await user.click(deleteButtons[0]!);
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // PJ001 削除確定 -> 配下案件存在のため拒否
      await user.click(screen.getAllByRole('button', { name: '削除' })[0]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('紐づく案件が存在するため削除できません');
      expect(screen.getByText('PJ001')).toBeInTheDocument();

      // PJ002 削除確定 -> 成功して一覧から消える
      await user.click(screen.getAllByRole('button', { name: '削除' })[1]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      await waitFor(() => {
        expect(screen.queryByText('PJ002')).not.toBeInTheDocument();
      });
    });
  });
});
