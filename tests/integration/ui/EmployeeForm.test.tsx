import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { EmployeeForm } from '../../../src/infrastructure/ui/EmployeeForm';
import {
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧表示・部分一致検索・新規登録・同姓同名即時許容・警告表示', () => {
    it('初期0件の状態で空メッセージを表示し、新規登録すると EMP001 が一覧に追加される', async () => {
      const user = userEvent.setup();
      render(<EmployeeForm />);

      expect(await screen.findByText('登録された社員がありません。')).toBeInTheDocument();

      await user.type(screen.getByLabelText('新規社員名'), 'トム・デマルコ');
      await user.click(screen.getByRole('button', { name: '登録' }));

      expect(await screen.findByText('EMP001')).toBeInTheDocument();
      expect(screen.getByText('トム・デマルコ')).toBeInTheDocument();
    });

    it('正本 Seed Data 存在時に同姓同名の即時登録・リアルタイム検索・空文字バリデーションエラーを確認できる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const user = userEvent.setup();
      render(<EmployeeForm />);

      expect(await screen.findByText('EMP001')).toBeInTheDocument();
      expect(screen.getByText('EMP002')).toBeInTheDocument();

      // 空文字登録はエラー
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('社員名を入力してください');

      // 同姓同名も警告・確認なしで即登録 -> EMP003
      await user.type(screen.getByLabelText('新規社員名'), 'トム・デマルコ');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByText('EMP003')).toBeInTheDocument();
      expect(screen.getAllByText('トム・デマルコ')).toHaveLength(2);

      // 部分一致検索（名称）
      const searchInput = screen.getByLabelText('検索（社員ID・社員名）');
      await user.type(searchInput, 'マーチン');
      await waitFor(() => {
        expect(screen.queryByText('EMP001')).not.toBeInTheDocument();
      });
      expect(screen.getByText('EMP002')).toBeInTheDocument();

      // 検索0件
      await user.clear(searchInput);
      await user.type(searchInput, '存在しない社員');
      expect(await screen.findByText('該当する社員がありません。')).toBeInTheDocument();

      // 空欄で全件復帰
      await user.clear(searchInput);
      expect(await screen.findByText('EMP001')).toBeInTheDocument();
      expect(screen.getByText('EMP003')).toBeInTheDocument();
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

      render(<EmployeeForm />);

      expect(await screen.findByText(/一時的にメモリ保持モードで動作しています/)).toBeInTheDocument();
    });
  });

  describe('US2: 社員名の編集・更新・キャンセル', () => {
    it('既存社員を編集してキャンセル・空文字エラー・同姓同名更新ができる', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES);
      const user = userEvent.setup();
      render(<EmployeeForm />);

      expect(await screen.findByText('EMP001')).toBeInTheDocument();

      // 編集キャンセル
      await user.click(screen.getAllByRole('button', { name: '編集' })[0]!);
      const editInput = screen.getByLabelText('EMP001 の社員名を編集');
      await user.clear(editInput);
      await user.type(editInput, 'キャンセル名');
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.getByText('トム・デマルコ')).toBeInTheDocument();

      // 空文字エラー
      await user.click(screen.getAllByRole('button', { name: '編集' })[0]!);
      const editInput2 = screen.getByLabelText('EMP001 の社員名を編集');
      await user.clear(editInput2);
      await user.click(screen.getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('社員名を入力してください');

      // 他社員と同姓同名へ更新成功
      await user.type(editInput2, 'ロバート・マーチン');
      await user.click(screen.getByRole('button', { name: '保存' }));
      await waitFor(() => {
        expect(screen.getAllByText('ロバート・マーチン')).toHaveLength(2);
      });
    });
  });

  describe('US3: 参照整合性チェック付き削除と確認ステップ', () => {
    it('削除確認キャンセル・両方参照あり（EMP001）の双方明示拒否・未使用社員（EMP003）の削除成功ができる', async () => {
      RepositoryRegistry.seedEmployees(
        [...SEED_EMPLOYEES, { employeeId: 'EMP003', employeeName: '未使用社員' }],
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const user = userEvent.setup();
      render(<EmployeeForm />);

      expect(await screen.findByText('EMP003')).toBeInTheDocument();

      // 確認キャンセル
      await user.click(screen.getAllByRole('button', { name: '削除' })[0]!);
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // EMP001 削除確定 -> 双方明示して拒否
      await user.click(screen.getAllByRole('button', { name: '削除' })[0]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('社員時間単価');
      expect(alert).toHaveTextContent('月別案件社員工数');
      expect(screen.getByText('EMP001')).toBeInTheDocument();

      // EMP003 削除確定 -> 成功して一覧から消える
      await user.click(screen.getAllByRole('button', { name: '削除' })[2]!);
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      await waitFor(() => {
        expect(screen.queryByText('EMP003')).not.toBeInTheDocument();
      });
    });
  });
});
