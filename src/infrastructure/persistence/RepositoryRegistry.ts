import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MatterProps,
  MonthlyEmployeeWorkHoursProps,
  ProjectProps,
} from '../../domain/models';
import type {
  EmployeeHourlyRateRepository,
  EmployeeRepository,
  MatterRepository,
  MonthlyEmployeeWorkHoursRepository,
  ProjectRepository,
} from '../../domain/repositories';
import { InMemoryEmployeeHourlyRateRepository } from './InMemoryEmployeeHourlyRateRepository';
import { InMemoryEmployeeRepository } from './InMemoryEmployeeRepository';
import { InMemoryMatterRepository } from './InMemoryMatterRepository';
import { InMemoryMonthlyEmployeeWorkHoursRepository } from './InMemoryMonthlyEmployeeWorkHoursRepository';
import { InMemoryProjectRepository } from './InMemoryProjectRepository';
import { LocalStorageEmployeeHourlyRateRepository } from './LocalStorageEmployeeHourlyRateRepository';
import { LocalStorageEmployeeRepository } from './LocalStorageEmployeeRepository';
import { LocalStorageMatterRepository } from './LocalStorageMatterRepository';
import { LocalStorageMonthlyEmployeeWorkHoursRepository } from './LocalStorageMonthlyEmployeeWorkHoursRepository';
import { LocalStorageProjectRepository } from './LocalStorageProjectRepository';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';

type PersistenceBackend = 'localStorage' | 'inMemory';

export interface LocalStorageSnapshot {
  readonly projectsRaw: string | null;
  readonly mattersRaw: string | null;
  readonly employeesRaw: string | null;
  readonly employeeHourlyRatesRaw: string | null;
  readonly monthlyEmployeeWorkHoursRaw: string | null;
}

/**
 * リポジトリ具象実装の唯一の生成・切替・取得窓口（憲法 3.2 節）
 * - 本クラス以外でのリポジトリ具象クラスの直接 `new` を禁止する
 */
export class RepositoryRegistry {
  private static backend: PersistenceBackend = 'localStorage';
  private static projectRepository:
    | LocalStorageProjectRepository
    | InMemoryProjectRepository
    | null = null;
  private static matterRepository:
    | LocalStorageMatterRepository
    | InMemoryMatterRepository
    | null = null;
  private static employeeRepository:
    | LocalStorageEmployeeRepository
    | InMemoryEmployeeRepository
    | null = null;
  private static employeeHourlyRateRepository:
    | LocalStorageEmployeeHourlyRateRepository
    | InMemoryEmployeeHourlyRateRepository
    | null = null;
  private static monthlyEmployeeWorkHoursRepository:
    | LocalStorageMonthlyEmployeeWorkHoursRepository
    | InMemoryMonthlyEmployeeWorkHoursRepository
    | null = null;

  static getProjectRepository(): ProjectRepository {
    if (!RepositoryRegistry.projectRepository) {
      RepositoryRegistry.projectRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageProjectRepository()
          : new InMemoryProjectRepository();
    }
    return RepositoryRegistry.projectRepository;
  }

  static getMatterRepository(): MatterRepository {
    if (!RepositoryRegistry.matterRepository) {
      RepositoryRegistry.matterRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageMatterRepository()
          : new InMemoryMatterRepository();
    }
    return RepositoryRegistry.matterRepository;
  }

  static getEmployeeRepository(): EmployeeRepository {
    if (!RepositoryRegistry.employeeRepository) {
      RepositoryRegistry.employeeRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageEmployeeRepository()
          : new InMemoryEmployeeRepository();
    }
    return RepositoryRegistry.employeeRepository;
  }

  static getEmployeeHourlyRateRepository(): EmployeeHourlyRateRepository {
    if (!RepositoryRegistry.employeeHourlyRateRepository) {
      RepositoryRegistry.employeeHourlyRateRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageEmployeeHourlyRateRepository()
          : new InMemoryEmployeeHourlyRateRepository();
    }
    return RepositoryRegistry.employeeHourlyRateRepository;
  }

  static getMonthlyEmployeeWorkHoursRepository(): MonthlyEmployeeWorkHoursRepository {
    if (!RepositoryRegistry.monthlyEmployeeWorkHoursRepository) {
      RepositoryRegistry.monthlyEmployeeWorkHoursRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageMonthlyEmployeeWorkHoursRepository()
          : new InMemoryMonthlyEmployeeWorkHoursRepository();
    }
    return RepositoryRegistry.monthlyEmployeeWorkHoursRepository;
  }

  /** テスト用：すべてのリポジトリをインメモリ実装へ切り替える */
  static useInMemory(): void {
    RepositoryRegistry.backend = 'inMemory';
    RepositoryRegistry.projectRepository = new InMemoryProjectRepository();
    RepositoryRegistry.matterRepository = new InMemoryMatterRepository();
    RepositoryRegistry.employeeRepository = new InMemoryEmployeeRepository();
    RepositoryRegistry.employeeHourlyRateRepository = new InMemoryEmployeeHourlyRateRepository();
    RepositoryRegistry.monthlyEmployeeWorkHoursRepository =
      new InMemoryMonthlyEmployeeWorkHoursRepository();
  }

  /** 本番・結合テスト用：すべてのリポジトリを LocalStorage 実装へ切り替える */
  static useLocalStorage(storage?: Storage | null): void {
    RepositoryRegistry.backend = 'localStorage';
    RepositoryRegistry.projectRepository = new LocalStorageProjectRepository(storage);
    RepositoryRegistry.matterRepository = new LocalStorageMatterRepository(storage);
    RepositoryRegistry.employeeRepository = new LocalStorageEmployeeRepository(storage);
    RepositoryRegistry.employeeHourlyRateRepository = new LocalStorageEmployeeHourlyRateRepository(
      storage,
    );
    RepositoryRegistry.monthlyEmployeeWorkHoursRepository =
      new LocalStorageMonthlyEmployeeWorkHoursRepository(storage);
  }

  /** テスト・デバッグ用：プロジェクト系の正本シードデータを投入する */
  static seed(
    projects: readonly ProjectProps[],
    matters: readonly MatterProps[] = [],
    lastSequence?: number,
  ): void {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.projectRepository?.seed(projects, lastSequence);
    RepositoryRegistry.matterRepository?.seed(matters);
  }

  /** テスト・デバッグ用：社員系の正本シードデータを投入する */
  static seedEmployees(
    employees: readonly EmployeeProps[],
    hourlyRates: readonly EmployeeHourlyRateProps[] = [],
    workHours: readonly MonthlyEmployeeWorkHoursProps[] = [],
    lastSequence?: number,
  ): void {
    RepositoryRegistry.getEmployeeRepository();
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();
    RepositoryRegistry.employeeRepository?.seed(employees, lastSequence);
    RepositoryRegistry.employeeHourlyRateRepository?.seed(hourlyRates);
    RepositoryRegistry.monthlyEmployeeWorkHoursRepository?.seed(workHours);
  }

  /** テスト・デバッグ用：全リポジトリを 0 件・カウンタ 0 へ初期化する */
  static clearAll(): void {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.getEmployeeRepository();
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();
    RepositoryRegistry.projectRepository?.clear();
    RepositoryRegistry.matterRepository?.clear();
    RepositoryRegistry.employeeRepository?.clear();
    RepositoryRegistry.employeeHourlyRateRepository?.clear();
    RepositoryRegistry.monthlyEmployeeWorkHoursRepository?.clear();
  }

  /** UI 通知用：Project ストレージ状態を取得する（後方互換エイリアス） */
  static getStorageStatus(): StorageStatus {
    return RepositoryRegistry.getProjectStorageStatus();
  }

  /** UI 通知用：Project ストレージ状態を取得する */
  static getProjectStorageStatus(): StorageStatus {
    RepositoryRegistry.getProjectRepository();
    if (RepositoryRegistry.projectRepository instanceof LocalStorageProjectRepository) {
      return RepositoryRegistry.projectRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** UI 通知用：Employee ストレージ状態を取得する */
  static getEmployeeStorageStatus(): StorageStatus {
    RepositoryRegistry.getEmployeeRepository();
    if (RepositoryRegistry.employeeRepository instanceof LocalStorageEmployeeRepository) {
      return RepositoryRegistry.employeeRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** テスト・Dev Portal 観測用：現在の Project 採番カウンタ値を取得する */
  static getProjectLastSequence(): number {
    RepositoryRegistry.getProjectRepository();
    return RepositoryRegistry.projectRepository?.getLastSequence() ?? 0;
  }

  /** テスト・Dev Portal 観測用：現在の Employee 採番カウンタ値を取得する */
  static getEmployeeLastSequence(): number {
    RepositoryRegistry.getEmployeeRepository();
    return RepositoryRegistry.employeeRepository?.getLastSequence() ?? 0;
  }

  /** Dev Portal 観測用：LocalStorage の生保存内容を取得する */
  static inspectLocalStorage(): LocalStorageSnapshot {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.getEmployeeRepository();
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();
    const projectsRaw =
      RepositoryRegistry.projectRepository instanceof LocalStorageProjectRepository
        ? RepositoryRegistry.projectRepository.readRawStorage()
        : null;
    const mattersRaw =
      RepositoryRegistry.matterRepository instanceof LocalStorageMatterRepository
        ? RepositoryRegistry.matterRepository.readRawStorage()
        : null;
    const employeesRaw =
      RepositoryRegistry.employeeRepository instanceof LocalStorageEmployeeRepository
        ? RepositoryRegistry.employeeRepository.readRawStorage()
        : null;
    const employeeHourlyRatesRaw =
      RepositoryRegistry.employeeHourlyRateRepository instanceof
      LocalStorageEmployeeHourlyRateRepository
        ? RepositoryRegistry.employeeHourlyRateRepository.readRawStorage()
        : null;
    const monthlyEmployeeWorkHoursRaw =
      RepositoryRegistry.monthlyEmployeeWorkHoursRepository instanceof
      LocalStorageMonthlyEmployeeWorkHoursRepository
        ? RepositoryRegistry.monthlyEmployeeWorkHoursRepository.readRawStorage()
        : null;
    return {
      projectsRaw,
      mattersRaw,
      employeesRaw,
      employeeHourlyRatesRaw,
      monthlyEmployeeWorkHoursRaw,
    };
  }
}
