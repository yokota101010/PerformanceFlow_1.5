import type { ProjectProps } from '../../domain/models';
import type { ProjectRepository } from '../../domain/repositories';
import type { ProjectListQuery, SearchProjectsCriteria } from '../usecases';

/**
 * S01 プロジェクト一覧・部分一致検索クエリサービス（副作用ゼロ）
 */
export class ProjectListQueryService implements ProjectListQuery {
  private readonly projectRepository: ProjectRepository;

  constructor(projectRepository: ProjectRepository) {
    this.projectRepository = projectRepository;
  }

  async list(criteria?: SearchProjectsCriteria): Promise<readonly ProjectProps[]> {
    const projects = await this.projectRepository.findAll();
    const keyword = criteria?.keyword ?? '';
    return projects
      .filter((project) => project.matchesKeyword(keyword))
      .map((project) => project.toProps());
  }

  async findById(projectId: string): Promise<ProjectProps | null> {
    const project = await this.projectRepository.findById(projectId);
    return project ? project.toProps() : null;
  }
}
