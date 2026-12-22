import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { MemberForm } from '../../../src/infrastructure/ui/MemberForm';
import {
  SEED_MEMBERS,
  SEED_MEMBER_MONTHLY_RATES,
  SEED_ORDER_DETAILS,
  SEED_PARTNERS,
} from '../../fixtures/seedData';

describe('MemberForm UI 結合テスト', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  describe('US1: 一覧表示・検索/所属会社フィルタ・新規登録・発注先0件案内・警告表示', () => {
    it('初期0件かつ発注先0件の状態で空状態と発注先登録案内を表示し、登録を防止する', async () => {
      render(<MemberForm />);

      expect(await screen.findByText('登録された要員がありません。')).toBeInTheDocument();
      expect(
        screen.getByText(/発注先が登録されていません。先に S03（発注先管理）で発注先を登録してください/),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '登録' })).toBeDisabled();
    });

    it('発注先が存在すれば初期0件から新規登録でき、MEM001 が所属会社名付きで一覧に追加される', async () => {
      RepositoryRegistry.seedPartners(SEED_PARTNERS);
      const user = userEvent.setup();
      render(<MemberForm />);

      expect(await screen.findByText('登録された要員がありません。')).toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText('所属会社'), 'BP001');
      await user.type(screen.getByLabelText('氏名'), '坂本龍馬');
      await user.click(screen.getByRole('button', { name: '登録' }));

      const row = (await screen.findByText('MEM001')).closest('tr');
      expect(row).not.toBeNull();
      expect(within(row!).getByText('BP001 / Ａソフトウェア')).toBeInTheDocument();
      expect(within(row!).getByText('坂本龍馬')).toBeInTheDocument();
    });

    it('正本 Seed Data 存在時に4項目検索・所属会社フィルタ・同姓同名即時登録・未選択エラーを確認できる', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );
      const user = userEvent.setup();
      render(<MemberForm />);

      expect(await screen.findByText('MEM001')).toBeInTheDocument();
      expect(screen.getByText('MEM005')).toBeInTheDocument();

      // 所属会社未選択で登録 → エラー
      await user.type(screen.getByLabelText('氏名'), 'テスト要員');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('所属会社');

      // 同姓同名で登録（BP002・坂本龍馬）→ 警告なしで MEM006 登録成功
      await user.clear(screen.getByLabelText('氏名'));
      await user.selectOptions(screen.getByLabelText('所属会社'), 'BP002');
      await user.type(screen.getByLabelText('氏名'), '坂本龍馬');
      await user.click(screen.getByRole('button', { name: '登録' }));
      expect(await screen.findByText('MEM006')).toBeInTheDocument();

      // キーワード部分一致検索（発注先名「エンジニア」）
      const searchInput = screen.getByLabelText('検索（要員ID・氏名・所属会社ID・発注先名）');
      await user.type(searchInput, 'エンジニア');
      expect(await screen.findByText('MEM003')).toBeInTheDocument();
      expect(screen.getByText('MEM006')).toBeInTheDocument();
      expect(screen.queryByText('MEM001')).not.toBeInTheDocument();

      // 所属会社フィルタとの組み合わせ
      await user.clear(searchInput);
      const filterSelect = screen.getByLabelText('所属会社フィルタ');
      await user.selectOptions(filterSelect, 'BP002');
      expect(await screen.findByText('MEM003')).toBeInTheDocument();
      expect(screen.queryByText('MEM001')).not.toBeInTheDocument();

      // 一致0件
      await user.type(searchInput, '該当しない氏名');
      expect(await screen.findByText('該当する要員がありません。')).toBeInTheDocument();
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

      render(<MemberForm />);
      expect(await screen.findByRole('status')).toHaveTextContent('メモリ保持モード');
    });
  });

  describe('US2: 氏名の編集・更新・キャンセル（要員ID・所属会社は読み取り専用）', () => {
    it('既存要員を編集してキャンセル・空文字エラー・氏名更新ができる（所属会社は不変表示）', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );
      const user = userEvent.setup();
      render(<MemberForm />);

      const row = (await screen.findByText('MEM001')).closest('tr');
      expect(row).not.toBeNull();

      // 編集開始 → キャンセル
      await user.click(within(row!).getByRole('button', { name: '編集' }));
      expect(
        screen.getByText(/要員ID・所属会社は変更できません/),
      ).toBeInTheDocument();
      const editInput = screen.getByLabelText('MEM001 の氏名を編集');
      await user.clear(editInput);
      await user.type(editInput, '仮変更');
      await user.click(within(row!).getByRole('button', { name: 'キャンセル' }));
      expect(screen.getByText('坂本龍馬')).toBeInTheDocument();

      // 空文字エラー時は状態維持
      await user.click(within(row!).getByRole('button', { name: '編集' }));
      const editInput2 = screen.getByLabelText('MEM001 の氏名を編集');
      await user.clear(editInput2);
      await user.click(within(row!).getByRole('button', { name: '保存' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('氏名を入力してください');

      // 氏名更新成功（所属会社 BP001 / Ａソフトウェア は不変）
      await user.type(editInput2, '坂本龍馬（改訂）');
      await user.click(within(row!).getByRole('button', { name: '保存' }));
      expect(await screen.findByText('坂本龍馬（改訂）')).toBeInTheDocument();
      expect(within(row!).getByText('BP001 / Ａソフトウェア')).toBeInTheDocument();
    });
  });

  describe('US3: 参照整合性チェック付き削除と確認ステップ', () => {
    it('削除確認キャンセル・両方参照あり（MEM001）の双方明示拒否・未使用要員（MEM006）の削除成功ができる', async () => {
      RepositoryRegistry.seedMembers(
        SEED_PARTNERS,
        SEED_MEMBERS,
        SEED_MEMBER_MONTHLY_RATES,
        SEED_ORDER_DETAILS,
      );
      const user = userEvent.setup();
      render(<MemberForm />);

      // MEM001（要員別月単価・注文明細ともにあり）削除確認→キャンセル
      const mem1Row = (await screen.findByText('MEM001')).closest('tr');
      await user.click(within(mem1Row!).getByRole('button', { name: '削除' }));
      expect(screen.getByRole('region', { name: '削除確認' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));
      expect(screen.queryByRole('region', { name: '削除確認' })).not.toBeInTheDocument();

      // MEM001 削除確定 → 双方明示エラーで拒否
      await user.click(within(mem1Row!).getByRole('button', { name: '削除' }));
      await user.click(screen.getByRole('button', { name: '削除を確定' }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('要員別月単価');
      expect(alert).toHaveTextContent('注文明細');
      expect(screen.getByText('MEM001')).toBeInTheDocument();

      // 未使用の MEM006 を新規登録 → 確認ステップを経て削除成功
      await user.selectOptions(screen.getByLabelText('所属会社'), 'BP002');
      await user.type(screen.getByLabelText('氏名'), '大久保利通');
      await user.click(screen.getByRole('button', { name: '登録' }));
      const mem6Row = (await screen.findByText('MEM006')).closest('tr');
      await user.click(within(mem6Row!).getByRole('button', { name: '削除' }));
      await user.click(screen.getByRole('button', { name: '削除を確定' }));

      expect(await screen.findByText(/要員 MEM006（大久保利通）を削除しました/)).toBeInTheDocument();
      expect(screen.queryByText('MEM006')).not.toBeInTheDocument();
    });
  });
});
