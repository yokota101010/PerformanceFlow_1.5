import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { EmployeeListQueryService } from '../../application/queries/EmployeeListQueryService';
import { EmployeeManagementService } from '../../application/services/EmployeeManagementService';
import type { EmployeeProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

/**
 * S02 社員管理画面（Command 画面：Employee 単一集約のみ操作）
 */
export function EmployeeForm() {
  const [employees, setEmployees] = useState<readonly EmployeeProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [newEmployeeName, setNewEmployeeName] = useState<string>('');
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [editingEmployeeName, setEditingEmployeeName] = useState<string>('');
  const [confirmingDeleteEmployee, setConfirmingDeleteEmployee] = useState<EmployeeProps | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getEmployeeStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const queryService = useMemo(
    () => new EmployeeListQueryService(RepositoryRegistry.getEmployeeRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new EmployeeManagementService(
        RepositoryRegistry.getEmployeeRepository(),
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
      ),
    [],
  );

  const refreshList = useCallback(
    async (searchWord: string) => {
      const [allItems, filteredItems] = await Promise.all([
        queryService.list(),
        queryService.list({ keyword: searchWord }),
      ]);
      setTotalCount(allItems.length);
      setEmployees(filteredItems);
      setStorageStatus(RepositoryRegistry.getEmployeeStorageStatus());
    },
    [queryService],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [allItems, filteredItems] = await Promise.all([
          queryService.list(),
          queryService.list({ keyword }),
        ]);
        if (!active) {
          return;
        }
        setTotalCount(allItems.length);
        setEmployees(filteredItems);
        setStorageStatus(RepositoryRegistry.getEmployeeStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : '社員一覧の読み込みに失敗しました。',
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [keyword, queryService]);

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const created = await commandService.register({ employeeName: newEmployeeName });
      setNewEmployeeName('');
      await refreshList(keyword);
      setSuccessMessage(`社員 ${created.employeeId}（${created.employeeName}）を登録しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '社員の登録に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (employee: EmployeeProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeleteEmployee(null);
    setEditingEmployeeId(employee.employeeId);
    setEditingEmployeeName(employee.employeeName);
  };

  const handleCancelEdit = () => {
    setEditingEmployeeId(null);
    setEditingEmployeeName('');
  };

  const handleSaveEdit = async (employeeId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        employeeId,
        employeeName: editingEmployeeName,
      });
      setEditingEmployeeId(null);
      setEditingEmployeeName('');
      await refreshList(keyword);
      setSuccessMessage(`社員 ${updated.employeeId}（${updated.employeeName}）を更新しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '社員の更新に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (employee: EmployeeProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingEmployeeId(null);
    setConfirmingDeleteEmployee(employee);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeleteEmployee) {
      return;
    }
    const target = confirmingDeleteEmployee;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({ employeeId: target.employeeId });
      setConfirmingDeleteEmployee(null);
      await refreshList(keyword);
      setSuccessMessage(`社員 ${target.employeeId}（${target.employeeName}）を削除しました。`);
    } catch (error) {
      setConfirmingDeleteEmployee(null);
      setErrorMessage(error instanceof Error ? error.message : '社員の削除に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveSearch = keyword.trim().length > 0;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S02: 社員管理</h1>
          <p className="pf-subtitle">
            自社社員マスタを登録・検索・更新・削除します（IDは EMP001〜EMP999 で自動採番、同姓同名可）。
          </p>
        </div>
      </div>

      {storageStatus.mode === 'inMemoryFallback' && storageStatus.warningMessage && (
        <div className="pf-alert pf-alert-warning" role="status">
          {storageStatus.warningMessage}
        </div>
      )}

      {errorMessage && (
        <div className="pf-alert pf-alert-error" role="alert">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="pf-alert pf-alert-success" role="status">
          {successMessage}
        </div>
      )}

      <section className="pf-card" aria-label="社員新規登録">
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-employee-name">
              新規社員名
            </label>
            <input
              id="new-employee-name"
              className="pf-input"
              type="text"
              value={newEmployeeName}
              onChange={(event) => setNewEmployeeName(event.target.value)}
              placeholder="例: トム・デマルコ"
              maxLength={300}
            />
          </div>
          <button className="pf-btn pf-btn-primary" type="submit" disabled={isSubmitting}>
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="社員一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="employee-search-keyword">
              検索（社員ID・社員名）
            </label>
            <input
              id="employee-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: EMP001 / マーチン）"
            />
          </div>
        </div>

        {confirmingDeleteEmployee && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              社員 <strong>{confirmingDeleteEmployee.employeeId}</strong>（
              {confirmingDeleteEmployee.employeeName}）を削除してもよろしいですか？
            </span>
            <div className="pf-actions">
              <button
                type="button"
                className="pf-btn pf-btn-danger"
                disabled={isSubmitting}
                onClick={() => void handleConfirmDelete()}
              >
                削除を確定
              </button>
              <button
                type="button"
                className="pf-btn pf-btn-secondary"
                disabled={isSubmitting}
                onClick={() => setConfirmingDeleteEmployee(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {employees.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveSearch
              ? '登録された社員がありません。'
              : '該当する社員がありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th style={{ width: 140 }}>社員ID</th>
                <th>社員名</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => {
                const isEditing = editingEmployeeId === employee.employeeId;
                return (
                  <tr key={employee.employeeId}>
                    <td className="pf-code">{employee.employeeId}</td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${employee.employeeId} の社員名を編集`}
                          className="pf-input"
                          type="text"
                          value={editingEmployeeName}
                          onChange={(event) => setEditingEmployeeName(event.target.value)}
                          maxLength={300}
                        />
                      ) : (
                        employee.employeeName
                      )}
                    </td>
                    <td>
                      <div className="pf-actions">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="pf-btn pf-btn-primary"
                              disabled={isSubmitting}
                              onClick={() => void handleSaveEdit(employee.employeeId)}
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-secondary"
                              disabled={isSubmitting}
                              onClick={handleCancelEdit}
                            >
                              キャンセル
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="pf-btn pf-btn-secondary"
                              disabled={isSubmitting}
                              onClick={() => handleStartEdit(employee)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(employee)}
                            >
                              削除
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
