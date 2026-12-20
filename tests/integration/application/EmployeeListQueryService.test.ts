import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeListQueryService } from '../../../src/application/queries/EmployeeListQueryService';
import { RepositoryRegistry } from '../../../src/infrastructure/persistence/RepositoryRegistry';
import { SEED_EMPLOYEES } from '../../fixtures/seedData';

describe('EmployeeListQueryService', () => {
  beforeEach(() => {
    RepositoryRegistry.useInMemory();
  });

  it('初期状態（0件）では空配列を返し、findById は null を返す', async () => {
    const query = new EmployeeListQueryService(RepositoryRegistry.getEmployeeRepository());

    expect(await query.list()).toEqual([]);
    expect(await query.findById('EMP001')).toBeNull();
  });

  it('社員ID昇順で全件取得でき、単一取得もできる', async () => {
    RepositoryRegistry.seedEmployees([
      { employeeId: 'EMP003', employeeName: 'マーチン・ファウラー' },
      ...SEED_EMPLOYEES,
    ]);
    const query = new EmployeeListQueryService(RepositoryRegistry.getEmployeeRepository());

    const all = await query.list();
    expect(all.map((e) => e.employeeId)).toEqual(['EMP001', 'EMP002', 'EMP003']);
    expect(await query.findById('EMP001')).toEqual(SEED_EMPLOYEES[0]);
  });

  it('キーワードによる社員ID・社員名の部分一致検索と空欄復帰ができる（副作用なし）', async () => {
    RepositoryRegistry.seedEmployees(SEED_EMPLOYEES);
    const repo = RepositoryRegistry.getEmployeeRepository();
    const query = new EmployeeListQueryService(repo);
    const seqBefore = RepositoryRegistry.getEmployeeLastSequence();

    expect(await query.list({ keyword: ' マーチン ' })).toEqual([SEED_EMPLOYEES[1]]);
    expect((await query.list({ keyword: 'EMP001' })).map((e) => e.employeeId)).toEqual(['EMP001']);
    expect(await query.list({ keyword: 'emp001' })).toEqual([]);
    expect(await query.list({ keyword: '該当なし' })).toEqual([]);
    expect(await query.list({ keyword: '' })).toHaveLength(2);

    expect(await repo.findAll()).toHaveLength(2);
    expect(RepositoryRegistry.getEmployeeLastSequence()).toBe(seqBefore);
  });
});
