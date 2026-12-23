import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { EmployeeHourlyRateForm } from '../../../src/infrastructure/ui/EmployeeHourlyRateForm';
import {
  SEED_EMPLOYEES,
  SEED_EMPLOYEE_HOURLY_RATES,
  SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
} from '../../fixtures/seedData';

describe('EmployeeHourlyRateForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧/終了日算出・検索/社員フィルタ・新規登録（YYYY-MM正規化）・社員0件案内・警告表示', () => {
    it('初期0件かつ社員0件の状態で空状態と社員登録案内を表示し、登録を防止する', async () => {
      render(<EmployeeHourlyRateForm />);

      expect(await screen.findByText('登録された社員時間単価がありません。')).toBeInTheDocument();
      expect(
        screen.getByText(/社員が登録されていません。先に S02（社員管理）で社員を登録してください/),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '登録' })).toBeDisabled();
    });

    it('正本 Seed Data の終了年月日表示・YYYY-MM からの自動 YYYY-MM-01 登録と再算出・検索/社員フィルタ・エラー表示ができる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const user = userEvent.setup();
      render(<EmployeeHourlyRateForm />);

      expect(await screen.findAllByText('2026-09-30')).toHaveLength(2);
      expect(screen.getAllByText('9999-12-31')).toHaveLength(2);

      // 未選択・未入力エラー
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('社員');

      // EMP001 に 2026-07（自動 YYYY-MM-01 正規化）を中間挿入 → 2026-04-01 の終了日が 2026-06-30 に再算出
      await user.selectOptions(screen.getByLabelText('社員'), 'EMP001');
      fireEvent.change(screen.getByLabelText('開始年月'), { target: { value: '2026-07' } });
      await user.type(screen.getByLabelText('単価（円/時間）'), '10500');
      await user.click(screen.getByRole('button', { name: '登録' }));

      expect(await screen.findByText('2026-07-01')).toBeInTheDocument();
      expect(screen.getByText('2026-06-30')).toBeInTheDocument();

      // 同一キー重複エラー
      fireEvent.change(screen.getByLabelText('開始年月'), { target: { value: '2026-07' } });
      await user.type(screen.getByLabelText('単価（円/時間）'), '12000');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('既に登録されています');

      // 社員フィルタ＋キーワード検索（絞り込んでも終了日 2026-06-30 が歪まない）
      await user.selectOptions(screen.getByLabelText('社員フィルタ'), 'EMP001');
      const searchInput = screen.getByLabelText('検索（社員ID・社員名・開始年月・終了年月日・単価）');
      await user.type(searchInput, '2026-04-01');
      expect(await screen.findByText('2026-06-30')).toBeInTheDocument();
      expect(screen.queryByText('2026-07-01')).not.toBeInTheDocument();

      // 該当なし
      await user.clear(searchInput);
      await user.type(searchInput, '該当なし99999');
      expect(await screen.findByText('該当する社員時間単価がありません。')).toBeInTheDocument();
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

      render(<EmployeeHourlyRateForm />);
      expect(await screen.findByRole('status')).toHaveTextContent('メモリ保持モード');
    });
  });

  describe('US2: 単価の編集・更新・キャンセル（複合PK・終了年月日は読み取り専用）', () => {
    it('既存履歴を編集してキャンセル・不正単価エラー・単価更新成功ができる', async () => {
      RepositoryRegistry.seedEmployees(SEED_EMPLOYEES, SEED_EMPLOYEE_HOURLY_RATES);
      const user = userEvent.setup();
      render(<EmployeeHourlyRateForm />);

      const allRows = await screen.findAllByRole('row');
      // 1行目はヘッダ、2行目が (EMP001, 2026-04-01)
      const targetRow = allRows[1]!;

      await user.click(within(targetRow).getByRole('button', { name: '編集' }));
      expect(screen.getByText(/社員・開始年月は変更できません/)).toBeInTheDocument();
      const editInput = screen.getByLabelText('EMP001 2026-04-01 の単価を編集');
      await user.clear(editInput);
      await user.type(editInput, '99999');
      await user.click(within(targetRow).getByRole('button', { name: 'キャンセル' }));
      expect(within(targetRow).getByText('10,000円')).toBeInTheDocument();

      // 0円エラー時は状態維持
      await user.click(within(targetRow).getByRole('button', { name: '編集' }));
      const editInput2 = screen.getByLabelText('EMP001 2026-04-01 の単価を編集');
      await user.clear(editInput2);
      await user.type(editInput2, '0');
      await user.click(within(targetRow).getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('1 円以上の整数');

      // 正常更新
      await user.clear(editInput2);
      await user.type(editInput2, '10800');
      await user.click(within(targetRow).getByRole('button', { name: '保存' }));
      expect(await within(targetRow).findByText('10,800円')).toBeInTheDocument();
    });
  });

  describe('US3: Option B2 有効期間内工数チェック付き削除と終了日再算出', () => {
    it('削除確認キャンセル・期間内工数ありの削除拒否・未使用期間の削除成功と終了日再算出ができる', async () => {
      RepositoryRegistry.seedEmployees(
        SEED_EMPLOYEES,
        SEED_EMPLOYEE_HOURLY_RATES,
        SEED_MONTHLY_EMPLOYEE_WORK_HOURS,
      );
      const user = userEvent.setup();
      render(<EmployeeHourlyRateForm />);

      const rows = await screen.findAllByRole('row');
      const emp1AprilRow = rows[1]!;

      // 確認キャンセル
      await user.click(within(emp1AprilRow).getByRole('button', { name: '削除' }));
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // 工数実績あり（2026-08-01 / 2026-09-01）の削除確定 → 拒否
      await user.click(within(emp1AprilRow).getByRole('button', { name: '削除' }));
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('月別案件社員工数');
      expect(alert).toHaveTextContent('2026-08-01');

      // 未使用期間 2027-04 を登録 → 削除成功し 2027-03-31 が消えて 9999-12-31 へ戻る
      await user.selectOptions(screen.getByLabelText('社員'), 'EMP001');
      fireEvent.change(screen.getByLabelText('開始年月'), { target: { value: '2027-04' } });
      await user.type(screen.getByLabelText('単価（円/時間）'), '12000');
      await user.click(screen.getByRole('button', { name: '登録' }));

      const futureRow = (await screen.findByText('2027-04-01')).closest('tr');
      expect(screen.getByText('2027-03-31')).toBeInTheDocument();

      await user.click(within(futureRow!).getByRole('button', { name: '削除' }));
      await user.click(screen.getByRole('button', { name: '削除を確定' }));

      expect(await screen.findByText(/EMP001（2027-04-01）を削除しました/)).toBeInTheDocument();
      expect(screen.queryByText('2027-04-01')).not.toBeInTheDocument();
      expect(screen.queryByText('2027-03-31')).not.toBeInTheDocument();
    });
  });
});
