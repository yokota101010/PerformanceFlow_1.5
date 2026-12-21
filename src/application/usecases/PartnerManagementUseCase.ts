import type { PartnerProps } from '../../domain/models';

export interface RegisterPartnerCommand {
  readonly partnerName: string;
}

export interface UpdatePartnerCommand {
  readonly partnerId: string;
  readonly partnerName: string;
}

export interface DeletePartnerCommand {
  readonly partnerId: string;
}

/**
 * S03 発注先管理 書き込み系ユースケース抽象インターフェース
 */
export interface PartnerManagementUseCase {
  register(command: RegisterPartnerCommand): Promise<PartnerProps>;
  update(command: UpdatePartnerCommand): Promise<PartnerProps>;
  delete(command: DeletePartnerCommand): Promise<void>;
}
