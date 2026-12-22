import type { QuarterProps } from '../../domain/models';

export interface RegisterQuarterCommand {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

export interface UpdateQuarterCommand {
  readonly quarterCode: string;
  readonly halfYearType: string;
  readonly periodLabel: string;
}

export interface DeleteQuarterCommand {
  readonly quarterCode: string;
}

/**
 * S05 四半期区分マスタ管理の書き込み系抽象インターフェース（Command）
 */
export interface QuarterManagementUseCase {
  register(command: RegisterQuarterCommand): Promise<QuarterProps>;
  update(command: UpdateQuarterCommand): Promise<QuarterProps>;
  delete(command: DeleteQuarterCommand): Promise<void>;
}
