import { PROJECT_ERROR_CODES, Project, ProjectDomainError } from '../../domain/models';
import type { ProjectProps } from '../../domain/models';
import type { MatterRepository, ProjectRepository } from '../../domain/repositories';
import type {
  DeleteProjectCommand,
  ProjectManagementUseCase,
  RegisterProjectCommand,
  UpdateProjectCommand,
} from '../usecases';

/**
 * S01 プロジェクト管理アプリケーションサービス（Command系・単一集約調整役）
 * - ドメインルール検証はすべて Project エンティティへ委譲する
 */
export class ProjectManagementService implements ProjectManagementUseCase {
  private readonly projectRepository: ProjectRepository;
  private readonly matterRepository: MatterRepository;

  constructor(projectRepository: ProjectRepository, matterRepository: MatterRepository) {
    this.projectRepository = projectRepository;
    this.matterRepository = matterRepository;
  }

  async register(command: RegisterProjectCommand): Promise<ProjectProps> {
    const existingProjects = await this.projectRepository.findAll();
    Project.validateUniqueName(command.projectName, existingProjects);

    const nextId = await this.projectRepository.nextIdentity();
    const project = Project.create({
      projectId: nextId,
      projectName: command.projectName,
    });

    await this.projectRepository.save(project);
    return project.toProps();
  }

  async update(command: UpdateProjectCommand): Promise<ProjectProps> {
    const existing = await this.projectRepository.findById(command.projectId);
    if (!existing) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.PROJECT_NOT_FOUND,
        `対象のプロジェクト（${command.projectId}）が見つかりません。`,
      );
    }

    const allProjects = await this.projectRepository.findAll();
    Project.validateUniqueName(command.projectName, allProjects, existing.projectId);

    const updated = existing.withProjectName(command.projectName);
    await this.projectRepository.save(updated);
    return updated.toProps();
  }

  async delete(command: DeleteProjectCommand): Promise<void> {
    const existing = await this.projectRepository.findById(command.projectId);
    if (!existing) {
      throw new ProjectDomainError(
        PROJECT_ERROR_CODES.PROJECT_NOT_FOUND,
        `対象のプロジェクト（${command.projectId}）が見つかりません。`,
      );
    }

    const hasRelatedMatters = await this.matterRepository.existsByProjectId(existing.projectId);
    Project.validateDeletable(hasRelatedMatters, existing.projectId);

    await this.projectRepository.delete(existing.projectId);
  }
}
