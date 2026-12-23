import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { AppShell } from '../../../src/infrastructure/ui/AppShell';

describe('AppShell 本番共通上部ナビゲーション', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  it('初回表示は S01（プロジェクト管理）で、S02〜S06 と往復切替できる', async () => {
    const user = userEvent.setup();
    render(<AppShell />);

    // 初回表示は S01
    expect(screen.getByRole('heading', { name: 'S01: プロジェクト管理' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S01: プロジェクト管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S02 へ切替
    await user.click(screen.getByRole('button', { name: 'S02: 社員管理' }));
    expect(await screen.findByRole('heading', { name: 'S02: 社員管理' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S02: 社員管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S03 へ切替
    await user.click(screen.getByRole('button', { name: 'S03: 発注先管理' }));
    expect(await screen.findByRole('heading', { name: 'S03: 発注先管理' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S03: 発注先管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S04 へ切替
    await user.click(screen.getByRole('button', { name: 'S04: 要員管理' }));
    expect(await screen.findByRole('heading', { name: 'S04: 要員管理' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S04: 要員管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S05 へ切替
    await user.click(screen.getByRole('button', { name: 'S05: 四半期区分マスタ管理' }));
    expect(
      await screen.findByRole('heading', { name: 'S05: 四半期区分マスタ管理' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S05: 四半期区分マスタ管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S06 へ切替
    await user.click(screen.getByRole('button', { name: 'S06: 社員時間単価管理' }));
    expect(
      await screen.findByRole('heading', { name: 'S06: 社員時間単価管理' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'S06: 社員時間単価管理' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // S01 へ戻る
    await user.click(screen.getByRole('button', { name: 'S01: プロジェクト管理' }));
    expect(
      await screen.findByRole('heading', { name: 'S01: プロジェクト管理' }),
    ).toBeInTheDocument();
  });
});
