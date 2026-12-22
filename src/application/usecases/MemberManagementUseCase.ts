import type { MemberProps } from '../../domain/models';

export interface RegisterMemberCommand {
  readonly partnerId: string;
  readonly memberName: string;
}

/** Option C 準拠: 更新対象は memberName のみ（memberId・partnerId は登録後不変） */
export interface UpdateMemberCommand {
  readonly memberId: string;
  readonly memberName: string;
}

export interface DeleteMemberCommand {
  readonly memberId: string;
}

/**
 * S04 要員管理の書き込み系抽象インターフェース（Command）
 */
export interface MemberManagementUseCase {
  register(command: RegisterMemberCommand): Promise<MemberProps>;
  update(command: UpdateMemberCommand): Promise<MemberProps>;
  delete(command: DeleteMemberCommand): Promise<void>;
}
