import type {
  EmployeeHourlyRateProps,
  EmployeeProps,
  MatterProps,
  MemberMonthlyRateProps,
  MemberProps,
  MonthlyEmployeeWorkHoursProps,
  OrderDetailProps,
  OrderProps,
  PartnerProps,
  ProjectProps,
  QuarterProps,
} from '../../domain/models';
import type {
  EmployeeHourlyRateRepository,
  EmployeeRepository,
  MatterRepository,
  MemberMonthlyRateRepository,
  MemberRepository,
  MonthlyEmployeeWorkHoursRepository,
  OrderDetailRepository,
  OrderRepository,
  PartnerRepository,
  ProjectRepository,
  QuarterRepository,
} from '../../domain/repositories';
import { InMemoryEmployeeHourlyRateRepository } from './InMemoryEmployeeHourlyRateRepository';
import { InMemoryEmployeeRepository } from './InMemoryEmployeeRepository';
import { InMemoryMatterRepository } from './InMemoryMatterRepository';
import { InMemoryMemberMonthlyRateRepository } from './InMemoryMemberMonthlyRateRepository';
import { InMemoryMemberRepository } from './InMemoryMemberRepository';
import { InMemoryMonthlyEmployeeWorkHoursRepository } from './InMemoryMonthlyEmployeeWorkHoursRepository';
import { InMemoryOrderDetailRepository } from './InMemoryOrderDetailRepository';
import { InMemoryOrderRepository } from './InMemoryOrderRepository';
import { InMemoryPartnerRepository } from './InMemoryPartnerRepository';
import { InMemoryProjectRepository } from './InMemoryProjectRepository';
import { InMemoryQuarterRepository } from './InMemoryQuarterRepository';
import { LocalStorageEmployeeHourlyRateRepository } from './LocalStorageEmployeeHourlyRateRepository';
import { LocalStorageEmployeeRepository } from './LocalStorageEmployeeRepository';
import { LocalStorageMatterRepository } from './LocalStorageMatterRepository';
import { LocalStorageMemberMonthlyRateRepository } from './LocalStorageMemberMonthlyRateRepository';
import { LocalStorageMemberRepository } from './LocalStorageMemberRepository';
import { LocalStorageMonthlyEmployeeWorkHoursRepository } from './LocalStorageMonthlyEmployeeWorkHoursRepository';
import { LocalStorageOrderDetailRepository } from './LocalStorageOrderDetailRepository';
import { LocalStorageOrderRepository } from './LocalStorageOrderRepository';
import { LocalStoragePartnerRepository } from './LocalStoragePartnerRepository';
import { LocalStorageProjectRepository } from './LocalStorageProjectRepository';
import { LocalStorageQuarterRepository } from './LocalStorageQuarterRepository';
import { INITIAL_STORAGE_STATUS } from './StorageStatus';
import type { StorageStatus } from './StorageStatus';

type PersistenceBackend = 'localStorage' | 'inMemory';

export interface LocalStorageSnapshot {
  readonly projectsRaw: string | null;
  readonly mattersRaw: string | null;
  readonly employeesRaw: string | null;
  readonly employeeHourlyRatesRaw: string | null;
  readonly monthlyEmployeeWorkHoursRaw: string | null;
  readonly partnersRaw: string | null;
  readonly membersRaw: string | null;
  readonly ordersRaw: string | null;
  readonly memberMonthlyRatesRaw: string | null;
  readonly orderDetailsRaw: string | null;
  readonly quartersRaw: string | null;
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
  private static partnerRepository:
    | LocalStoragePartnerRepository
    | InMemoryPartnerRepository
    | null = null;
  private static memberRepository:
    | LocalStorageMemberRepository
    | InMemoryMemberRepository
    | null = null;
  private static orderRepository:
    | LocalStorageOrderRepository
    | InMemoryOrderRepository
    | null = null;
  private static memberMonthlyRateRepository:
    | LocalStorageMemberMonthlyRateRepository
    | InMemoryMemberMonthlyRateRepository
    | null = null;
  private static orderDetailRepository:
    | LocalStorageOrderDetailRepository
    | InMemoryOrderDetailRepository
    | null = null;
  private static quarterRepository:
    | LocalStorageQuarterRepository
    | InMemoryQuarterRepository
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

  static getPartnerRepository(): PartnerRepository {
    if (!RepositoryRegistry.partnerRepository) {
      RepositoryRegistry.partnerRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStoragePartnerRepository()
          : new InMemoryPartnerRepository();
    }
    return RepositoryRegistry.partnerRepository;
  }

  static getMemberRepository(): MemberRepository {
    if (!RepositoryRegistry.memberRepository) {
      RepositoryRegistry.memberRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageMemberRepository()
          : new InMemoryMemberRepository();
    }
    return RepositoryRegistry.memberRepository;
  }

  static getOrderRepository(): OrderRepository {
    if (!RepositoryRegistry.orderRepository) {
      RepositoryRegistry.orderRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageOrderRepository()
          : new InMemoryOrderRepository();
    }
    return RepositoryRegistry.orderRepository;
  }

  static getMemberMonthlyRateRepository(): MemberMonthlyRateRepository {
    if (!RepositoryRegistry.memberMonthlyRateRepository) {
      RepositoryRegistry.memberMonthlyRateRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageMemberMonthlyRateRepository()
          : new InMemoryMemberMonthlyRateRepository();
    }
    return RepositoryRegistry.memberMonthlyRateRepository;
  }

  static getOrderDetailRepository(): OrderDetailRepository {
    if (!RepositoryRegistry.orderDetailRepository) {
      RepositoryRegistry.orderDetailRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageOrderDetailRepository()
          : new InMemoryOrderDetailRepository();
    }
    return RepositoryRegistry.orderDetailRepository;
  }

  static getQuarterRepository(): QuarterRepository {
    if (!RepositoryRegistry.quarterRepository) {
      RepositoryRegistry.quarterRepository =
        RepositoryRegistry.backend === 'localStorage'
          ? new LocalStorageQuarterRepository()
          : new InMemoryQuarterRepository();
    }
    return RepositoryRegistry.quarterRepository;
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
    RepositoryRegistry.partnerRepository = new InMemoryPartnerRepository();
    RepositoryRegistry.memberRepository = new InMemoryMemberRepository();
    RepositoryRegistry.orderRepository = new InMemoryOrderRepository();
    RepositoryRegistry.memberMonthlyRateRepository = new InMemoryMemberMonthlyRateRepository();
    RepositoryRegistry.orderDetailRepository = new InMemoryOrderDetailRepository();
    RepositoryRegistry.quarterRepository = new InMemoryQuarterRepository();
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
    RepositoryRegistry.partnerRepository = new LocalStoragePartnerRepository(storage);
    RepositoryRegistry.memberRepository = new LocalStorageMemberRepository(storage);
    RepositoryRegistry.orderRepository = new LocalStorageOrderRepository(storage);
    RepositoryRegistry.memberMonthlyRateRepository = new LocalStorageMemberMonthlyRateRepository(
      storage,
    );
    RepositoryRegistry.orderDetailRepository = new LocalStorageOrderDetailRepository(storage);
    RepositoryRegistry.quarterRepository = new LocalStorageQuarterRepository(storage);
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

  /** テスト・デバッグ用：発注先系の正本シードデータを投入する */
  static seedPartners(
    partners: readonly PartnerProps[],
    members: readonly MemberProps[] = [],
    orders: readonly OrderProps[] = [],
    lastSequence?: number,
  ): void {
    RepositoryRegistry.getPartnerRepository();
    RepositoryRegistry.getMemberRepository();
    RepositoryRegistry.getOrderRepository();
    RepositoryRegistry.partnerRepository?.seed(partners, lastSequence);
    RepositoryRegistry.memberRepository?.seed(members);
    RepositoryRegistry.orderRepository?.seed(orders);
  }

  /** テスト・デバッグ用：要員系の正本シードデータを投入する */
  static seedMembers(
    partners: readonly PartnerProps[],
    members: readonly MemberProps[] = [],
    memberMonthlyRates: readonly MemberMonthlyRateProps[] = [],
    orderDetails: readonly OrderDetailProps[] = [],
    lastSequence?: number,
  ): void {
    RepositoryRegistry.getPartnerRepository();
    RepositoryRegistry.getMemberRepository();
    RepositoryRegistry.getMemberMonthlyRateRepository();
    RepositoryRegistry.getOrderDetailRepository();
    RepositoryRegistry.partnerRepository?.seed(partners);
    RepositoryRegistry.memberRepository?.seed(members, lastSequence);
    RepositoryRegistry.memberMonthlyRateRepository?.seed(memberMonthlyRates);
    RepositoryRegistry.orderDetailRepository?.seed(orderDetails);
  }

  /** テスト・デバッグ用：四半期区分マスタのシードデータを投入する */
  static seedQuarters(quarters: readonly QuarterProps[]): void {
    RepositoryRegistry.getQuarterRepository();
    RepositoryRegistry.quarterRepository?.seed(quarters);
  }

  /** テスト・デバッグ用：全リポジトリを 0 件・カウンタ 0 へ初期化する */
  static clearAll(): void {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.getEmployeeRepository();
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();
    RepositoryRegistry.getPartnerRepository();
    RepositoryRegistry.getMemberRepository();
    RepositoryRegistry.getOrderRepository();
    RepositoryRegistry.getMemberMonthlyRateRepository();
    RepositoryRegistry.getOrderDetailRepository();
    RepositoryRegistry.getQuarterRepository();
    RepositoryRegistry.projectRepository?.clear();
    RepositoryRegistry.matterRepository?.clear();
    RepositoryRegistry.employeeRepository?.clear();
    RepositoryRegistry.employeeHourlyRateRepository?.clear();
    RepositoryRegistry.monthlyEmployeeWorkHoursRepository?.clear();
    RepositoryRegistry.partnerRepository?.clear();
    RepositoryRegistry.memberRepository?.clear();
    RepositoryRegistry.orderRepository?.clear();
    RepositoryRegistry.memberMonthlyRateRepository?.clear();
    RepositoryRegistry.orderDetailRepository?.clear();
    RepositoryRegistry.quarterRepository?.clear();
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

  /** UI 通知用：Partner ストレージ状態を取得する */
  static getPartnerStorageStatus(): StorageStatus {
    RepositoryRegistry.getPartnerRepository();
    if (RepositoryRegistry.partnerRepository instanceof LocalStoragePartnerRepository) {
      return RepositoryRegistry.partnerRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** UI 通知用：Member ストレージ状態を取得する */
  static getMemberStorageStatus(): StorageStatus {
    RepositoryRegistry.getMemberRepository();
    if (RepositoryRegistry.memberRepository instanceof LocalStorageMemberRepository) {
      return RepositoryRegistry.memberRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** UI 通知用：Quarter ストレージ状態を取得する */
  static getQuarterStorageStatus(): StorageStatus {
    RepositoryRegistry.getQuarterRepository();
    if (RepositoryRegistry.quarterRepository instanceof LocalStorageQuarterRepository) {
      return RepositoryRegistry.quarterRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  /** UI 通知用：EmployeeHourlyRate ストレージ状態を取得する */
  static getEmployeeHourlyRateStorageStatus(): StorageStatus {
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    if (
      RepositoryRegistry.employeeHourlyRateRepository instanceof
      LocalStorageEmployeeHourlyRateRepository
    ) {
      return RepositoryRegistry.employeeHourlyRateRepository.getStorageStatus();
    }
    return INITIAL_STORAGE_STATUS;
  }

  static getProjectLastSequence(): number {
    RepositoryRegistry.getProjectRepository();
    return RepositoryRegistry.projectRepository?.getLastSequence() ?? 0;
  }

  static getEmployeeLastSequence(): number {
    RepositoryRegistry.getEmployeeRepository();
    return RepositoryRegistry.employeeRepository?.getLastSequence() ?? 0;
  }

  static getPartnerLastSequence(): number {
    RepositoryRegistry.getPartnerRepository();
    return RepositoryRegistry.partnerRepository?.getLastSequence() ?? 0;
  }

  static getMemberLastSequence(): number {
    RepositoryRegistry.getMemberRepository();
    return RepositoryRegistry.memberRepository?.getLastSequence() ?? 0;
  }

  /** Dev Portal 観測用：LocalStorage の生保存内容を取得する */
  static inspectLocalStorage(): LocalStorageSnapshot {
    RepositoryRegistry.getProjectRepository();
    RepositoryRegistry.getMatterRepository();
    RepositoryRegistry.getEmployeeRepository();
    RepositoryRegistry.getEmployeeHourlyRateRepository();
    RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository();
    RepositoryRegistry.getPartnerRepository();
    RepositoryRegistry.getMemberRepository();
    RepositoryRegistry.getOrderRepository();
    RepositoryRegistry.getMemberMonthlyRateRepository();
    RepositoryRegistry.getOrderDetailRepository();
    RepositoryRegistry.getQuarterRepository();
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
    const partnersRaw =
      RepositoryRegistry.partnerRepository instanceof LocalStoragePartnerRepository
        ? RepositoryRegistry.partnerRepository.readRawStorage()
        : null;
    const membersRaw =
      RepositoryRegistry.memberRepository instanceof LocalStorageMemberRepository
        ? RepositoryRegistry.memberRepository.readRawStorage()
        : null;
    const ordersRaw =
      RepositoryRegistry.orderRepository instanceof LocalStorageOrderRepository
        ? RepositoryRegistry.orderRepository.readRawStorage()
        : null;
    const memberMonthlyRatesRaw =
      RepositoryRegistry.memberMonthlyRateRepository instanceof
      LocalStorageMemberMonthlyRateRepository
        ? RepositoryRegistry.memberMonthlyRateRepository.readRawStorage()
        : null;
    const orderDetailsRaw =
      RepositoryRegistry.orderDetailRepository instanceof LocalStorageOrderDetailRepository
        ? RepositoryRegistry.orderDetailRepository.readRawStorage()
        : null;
    const quartersRaw =
      RepositoryRegistry.quarterRepository instanceof LocalStorageQuarterRepository
        ? RepositoryRegistry.quarterRepository.readRawStorage()
        : null;
    return {
      projectsRaw,
      mattersRaw,
      employeesRaw,
      employeeHourlyRatesRaw,
      monthlyEmployeeWorkHoursRaw,
      partnersRaw,
      membersRaw,
      ordersRaw,
      memberMonthlyRatesRaw,
      orderDetailsRaw,
      quartersRaw,
    };
  }
}
