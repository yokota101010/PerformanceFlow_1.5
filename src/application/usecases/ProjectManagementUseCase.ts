import type { ProjectProps } from '../../domain/models';

export interface RegisterProjectCommand {
  readonly projectName: string;
}

export interface UpdateProjectCommand {
  readonly projectId: string;
  readonly projectName: string;
}

export interface DeleteProjectCommand {
  readonly projectId: string;
}

/**
 * S01 プロジェクト管理 書き込み系ユースケース抽象インターフェース
 */
export interface ProjectManagementUseCase {
  register(command: RegisterProjectCommand): Promise<ProjectProps>;
  update(command: UpdateProjectCommand): Promise<ProjectProps>;
  delete(command: DeleteProjectCommand): Promise<void>;
}
