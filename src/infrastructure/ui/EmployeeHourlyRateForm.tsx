import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { EmployeeHourlyRateQueryService } from '../../application/queries/EmployeeHourlyRateQueryService';
import { EmployeeListQueryService } from '../../application/queries/EmployeeListQueryService';
import { EmployeeHourlyRateService } from '../../application/services/EmployeeHourlyRateService';
import type { EmployeeHourlyRateListItem } from '../../application/usecases';
import type { EmployeeProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

const YEAR_MONTH_INPUT_PATTERN = /^\d{4}-\d{2}$/;

function normalizeMonthInputToStartMonth(monthValue: string): string {
  const trimmed = monthValue.trim();
  if (YEAR_MONTH_INPUT_PATTERN.test(trimmed)) {
    return `${trimmed}-01`;
  }
  return trimmed;
}

function parseRateInput(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return Number.NaN;
  }
  return Number(trimmed);
}

/**
 * S06 社員時間単価管理画面（Command 画面：EmployeeHourlyRate 単一集約のみ操作）
 * - 社員選択肢の取得には既存の EmployeeListQueryService（読み取り専用）を再利用する
 * - 開始年月は年月入力（YYYY-MM）を受け取り送信時に自動で YYYY-MM-01 へ正規化する（Option A）
 * - 複合主キー (employeeId, startMonth) は登録後不変とし、更新対象は単価のみとする
 */
export function EmployeeHourlyRateForm() {
  const [rates, setRates] = useState<readonly EmployeeHourlyRateListItem[]>([]);
  const [employees, setEmployees] = useState<readonly EmployeeProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [filterEmployeeId, setFilterEmployeeId] = useState<string>('');
  const [newEmployeeId, setNewEmployeeId] = useState<string>('');
  const [newYearMonth, setNewYearMonth] = useState<string>('');
  const [newHourlyRate, setNewHourlyRate] = useState<string>('');
  const [editingKey, setEditingKey] = useState<{ employeeId: string; startMonth: string } | null>(
    null,
  );
  const [editingHourlyRate, setEditingHourlyRate] = useState<string>('');
  const [confirmingDeleteRate, setConfirmingDeleteRate] =
    useState<EmployeeHourlyRateListItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getEmployeeHourlyRateStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const rateQueryService = useMemo(
    () =>
      new EmployeeHourlyRateQueryService(
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getEmployeeRepository(),
      ),
    [],
  );
  const employeeQueryService = useMemo(
    () => new EmployeeListQueryService(RepositoryRegistry.getEmployeeRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new EmployeeHourlyRateService(
        RepositoryRegistry.getEmployeeHourlyRateRepository(),
        RepositoryRegistry.getEmployeeRepository(),
        RepositoryRegistry.getMonthlyEmployeeWorkHoursRepository(),
      ),
    [],
  );

  const refreshData = useCallback(
    async (searchWord: string, empFilter: string) => {
      const [allRates, filteredRates, employeeOptions] = await Promise.all([
        rateQueryService.list(),
        rateQueryService.list({ keyword: searchWord, employeeId: empFilter }),
        employeeQueryService.list(),
      ]);
      setTotalCount(allRates.length);
      setRates(filteredRates);
      setEmployees(employeeOptions);
      setStorageStatus(RepositoryRegistry.getEmployeeHourlyRateStorageStatus());
    },
    [rateQueryService, employeeQueryService],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [allRates, filteredRates, employeeOptions] = await Promise.all([
          rateQueryService.list(),
          rateQueryService.list({ keyword, employeeId: filterEmployeeId }),
          employeeQueryService.list(),
        ]);
        if (!active) {
          return;
        }
        setTotalCount(allRates.length);
        setRates(filteredRates);
        setEmployees(employeeOptions);
        setStorageStatus(RepositoryRegistry.getEmployeeHourlyRateStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : '社員時間単価一覧の読み込みに失敗しました。',
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [keyword, filterEmployeeId, rateQueryService, employeeQueryService]);

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newEmployeeId.trim().length === 0) {
      setErrorMessage('社員を選択してください。');
      return;
    }
    if (newYearMonth.trim().length === 0) {
      setErrorMessage('開始年月を入力してください。');
      return;
    }

    setIsSubmitting(true);
    try {
      const startMonth = normalizeMonthInputToStartMonth(newYearMonth);
      const created = await commandService.register({
        employeeId: newEmployeeId,
        startMonth,
        hourlyRate: parseRateInput(newHourlyRate),
      });
      setNewYearMonth('');
      setNewHourlyRate('');
      await refreshData(keyword, filterEmployeeId);
      setSuccessMessage(
        `社員時間単価 ${created.employeeId}（${created.startMonth} / ${created.hourlyRate.toLocaleString('ja-JP')}円）を登録しました。`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : '社員時間単価の登録に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (rate: EmployeeHourlyRateListItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeleteRate(null);
    setEditingKey({ employeeId: rate.employeeId, startMonth: rate.startMonth });
    setEditingHourlyRate(String(rate.hourlyRate));
  };

  const handleCancelEdit = () => {
    setEditingKey(null);
    setEditingHourlyRate('');
  };

  const handleSaveEdit = async (employeeId: string, startMonth: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        employeeId,
        startMonth,
        hourlyRate: parseRateInput(editingHourlyRate),
      });
      setEditingKey(null);
      setEditingHourlyRate('');
      await refreshData(keyword, filterEmployeeId);
      setSuccessMessage(
        `社員時間単価 ${updated.employeeId}（${updated.startMonth}）を ${updated.hourlyRate.toLocaleString('ja-JP')}円 へ更新しました。`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : '社員時間単価の更新に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (rate: EmployeeHourlyRateListItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingKey(null);
    setConfirmingDeleteRate(rate);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeleteRate) {
      return;
    }
    const target = confirmingDeleteRate;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({
        employeeId: target.employeeId,
        startMonth: target.startMonth,
      });
      setConfirmingDeleteRate(null);
      await refreshData(keyword, filterEmployeeId);
      setSuccessMessage(
        `社員時間単価 ${target.employeeId}（${target.startMonth}）を削除しました。`,
      );
    } catch (error) {
      setConfirmingDeleteRate(null);
      setErrorMessage(
        error instanceof Error ? error.message : '社員時間単価の削除に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasEmployees = employees.length > 0;
  const hasActiveFilter = keyword.trim().length > 0 || filterEmployeeId.trim().length > 0;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S06: 社員時間単価管理</h1>
          <p className="pf-subtitle">
            自社社員の適用開始年月別・時間単価履歴を管理します（終了年月日は同一社員の履歴から自動算出されます）。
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

      <section className="pf-card" aria-label="社員時間単価新規登録">
        {!hasEmployees && (
          <p className="pf-subtitle" style={{ marginBottom: 12 }}>
            社員が登録されていません。先に S02（社員管理）で社員を登録してください。
          </p>
        )}
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-rate-employee">
              社員
            </label>
            <select
              id="new-rate-employee"
              className="pf-input"
              value={newEmployeeId}
              onChange={(event) => setNewEmployeeId(event.target.value)}
              disabled={!hasEmployees || isSubmitting}
            >
              <option value="">社員を選択してください</option>
              {employees.map((employee) => (
                <option key={employee.employeeId} value={employee.employeeId}>
                  {employee.employeeId} / {employee.employeeName}
                </option>
              ))}
            </select>
          </div>
          <div className="pf-field" style={{ maxWidth: 180 }}>
            <label className="pf-label" htmlFor="new-rate-start-month">
              開始年月
            </label>
            <input
              id="new-rate-start-month"
              className="pf-input"
              type="month"
              value={newYearMonth}
              onChange={(event) => setNewYearMonth(event.target.value)}
              disabled={!hasEmployees || isSubmitting}
            />
          </div>
          <div className="pf-field" style={{ maxWidth: 180 }}>
            <label className="pf-label" htmlFor="new-rate-hourly-rate">
              単価（円/時間）
            </label>
            <input
              id="new-rate-hourly-rate"
              className="pf-input"
              type="number"
              step="1"
              value={newHourlyRate}
              onChange={(event) => setNewHourlyRate(event.target.value)}
              placeholder="例: 10000"
              disabled={!hasEmployees || isSubmitting}
            />
          </div>
          <button
            className="pf-btn pf-btn-primary"
            type="submit"
            disabled={!hasEmployees || isSubmitting}
          >
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="社員時間単価一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="rate-search-keyword">
              検索（社員ID・社員名・開始年月・終了年月日・単価）
            </label>
            <input
              id="rate-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: EMP001 / 2026-04-01 / 11000）"
            />
          </div>
          <div className="pf-field" style={{ maxWidth: 260 }}>
            <label className="pf-label" htmlFor="rate-employee-filter">
              社員フィルタ
            </label>
            <select
              id="rate-employee-filter"
              className="pf-input"
              value={filterEmployeeId}
              onChange={(event) => setFilterEmployeeId(event.target.value)}
            >
              <option value="">すべての社員</option>
              {employees.map((employee) => (
                <option key={employee.employeeId} value={employee.employeeId}>
                  {employee.employeeId} / {employee.employeeName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {editingKey && (
          <p className="pf-subtitle" style={{ marginBottom: 12 }}>
            社員・開始年月は変更できません（開始年月を変更したい場合は、有効期間内に工数実績がない状態で削除のうえ再登録してください）。
          </p>
        )}

        {confirmingDeleteRate && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              社員時間単価 <strong>{confirmingDeleteRate.employeeId}</strong>（
              {confirmingDeleteRate.employeeName} / {confirmingDeleteRate.startMonth} 〜{' '}
              {confirmingDeleteRate.effectiveEndDate}）を削除してもよろしいですか？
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
                onClick={() => setConfirmingDeleteRate(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {rates.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveFilter
              ? '登録された社員時間単価がありません。'
              : '該当する社員時間単価がありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th>社員</th>
                <th style={{ width: 140 }}>開始年月</th>
                <th style={{ width: 150 }}>終了年月日（算出）</th>
                <th style={{ width: 160 }}>単価（円/時間）</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => {
                const isEditing =
                  editingKey !== null &&
                  editingKey.employeeId === rate.employeeId &&
                  editingKey.startMonth === rate.startMonth;
                return (
                  <tr key={`${rate.employeeId}::${rate.startMonth}`}>
                    <td>
                      <span className="pf-code">{rate.employeeId}</span> / {rate.employeeName}
                    </td>
                    <td className="pf-code">{rate.startMonth}</td>
                    <td className="pf-code">{rate.effectiveEndDate}</td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${rate.employeeId} ${rate.startMonth} の単価を編集`}
                          className="pf-input"
                          type="number"
                          step="1"
                          value={editingHourlyRate}
                          onChange={(event) => setEditingHourlyRate(event.target.value)}
                        />
                      ) : (
                        `${rate.hourlyRate.toLocaleString('ja-JP')}円`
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
                              onClick={() => void handleSaveEdit(rate.employeeId, rate.startMonth)}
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
                              onClick={() => handleStartEdit(rate)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(rate)}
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
