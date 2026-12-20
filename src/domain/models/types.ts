/**
 * ドメインモデルのデータ契約（純粋な interface のみ定義し、具象クラスはインポートしない）
 */

export interface ProjectProps {
  readonly projectId: string;
  readonly projectName: string;
}

export interface MatterProps {
  readonly projectId: string;
  readonly matterId: string;
  readonly matterName: string;
  readonly startDate: string;
  readonly endDate: string;
}
