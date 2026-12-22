import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { QuarterListQueryService } from '../../application/queries/QuarterListQueryService';
import { QuarterManagementService } from '../../application/services/QuarterManagementService';
import { QUARTER_CONSTRAINTS, Quarter } from '../../domain/models';
import type { HalfYearType, QuarterCode, QuarterProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

/**
 * S05 四半期区分マスタ管理画面（Command 画面：Quarter 単一集約のみ操作）
 * - 自然キー 1Q〜4Q の登録・一覧・3項目部分一致検索・期区分/期間更新・確認付き削除を提供する
 * - Option A 準拠：1Q/2Q＝上期、3Q/4Q＝下期（選択連動による入力補助＋ドメイン層での強制検証）
 */
export function QuarterForm() {
  const [quarters, setQuarters] = useState<readonly QuarterProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [newQuarterCode, setNewQuarterCode] = useState<QuarterCode>('1Q');
  const [newHalfYearType, setNewHalfYearType] = useState<HalfYearType>('上期');
  const [newPeriodLabel, setNewPeriodLabel] = useState<string>('');
  const [editingQuarterCode, setEditingQuarterCode] = useState<QuarterCode | null>(null);
  const [editingHalfYearType, setEditingHalfYearType] = useState<HalfYearType>('上期');
  const [editingPeriodLabel, setEditingPeriodLabel] = useState<string>('');
  const [confirmingDeleteQuarter, setConfirmingDeleteQuarter] = useState<QuarterProps | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getQuarterStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const queryService = useMemo(
    () => new QuarterListQueryService(RepositoryRegistry.getQuarterRepository()),
    [],
  );
  const commandService = useMemo(
    () => new QuarterManagementService(RepositoryRegistry.getQuarterRepository()),
    [],
  );

  const refreshList = useCallback(
    async (searchWord: string) => {
      const [allItems, filteredItems] = await Promise.all([
        queryService.list(),
        queryService.list({ keyword: searchWord }),
      ]);
      setTotalCount(allItems.length);
      setQuarters(filteredItems);
      setStorageStatus(RepositoryRegistry.getQuarterStorageStatus());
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
        setQuarters(filteredItems);
        setStorageStatus(RepositoryRegistry.getQuarterStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : '四半期区分一覧の読み込みに失敗しました。',
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [keyword, queryService]);

  const handleSelectNewQuarterCode = (code: QuarterCode) => {
    setNewQuarterCode(code);
    setNewHalfYearType(Quarter.expectedHalfYearType(code));
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const created = await commandService.register({
        quarterCode: newQuarterCode,
        halfYearType: newHalfYearType,
        periodLabel: newPeriodLabel,
      });
      setNewPeriodLabel('');
      await refreshList(keyword);
      setSuccessMessage(
        `四半期区分 ${created.quarterCode}（${created.halfYearType} / ${created.periodLabel}）を登録しました。`,
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '四半期区分の登録に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (quarter: QuarterProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeleteQuarter(null);
    setEditingQuarterCode(quarter.quarterCode);
    setEditingHalfYearType(quarter.halfYearType);
    setEditingPeriodLabel(quarter.periodLabel);
  };

  const handleCancelEdit = () => {
    setEditingQuarterCode(null);
    setEditingPeriodLabel('');
  };

  const handleSaveEdit = async (quarterCode: QuarterCode) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        quarterCode,
        halfYearType: editingHalfYearType,
        periodLabel: editingPeriodLabel,
      });
      setEditingQuarterCode(null);
      setEditingPeriodLabel('');
      await refreshList(keyword);
      setSuccessMessage(
        `四半期区分 ${updated.quarterCode}（${updated.halfYearType} / ${updated.periodLabel}）を更新しました。`,
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '四半期区分の更新に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (quarter: QuarterProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingQuarterCode(null);
    setConfirmingDeleteQuarter(quarter);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeleteQuarter) {
      return;
    }
    const target = confirmingDeleteQuarter;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({ quarterCode: target.quarterCode });
      setConfirmingDeleteQuarter(null);
      await refreshList(keyword);
      setSuccessMessage(`四半期区分 ${target.quarterCode} を削除しました。`);
    } catch (error) {
      setConfirmingDeleteQuarter(null);
      setErrorMessage(error instanceof Error ? error.message : '四半期区分の削除に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveSearch = keyword.trim().length > 0;
  const allQuartersRegistered = totalCount >= QUARTER_CONSTRAINTS.VALID_CODES.length;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S05: 四半期区分マスタ管理</h1>
          <p className="pf-subtitle">
            会計年度の四半期区分（1Q〜4Q）・期区分（1Q/2Q＝上期・3Q/4Q＝下期）・期間テンプレートを管理します。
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

      <section className="pf-card" aria-label="四半期区分新規登録">
        {allQuartersRegistered && (
          <p className="pf-subtitle" style={{ marginBottom: 12 }}>
            すべての四半期区分（1Q〜4Q）が登録済みです（各行の編集・削除は一覧から実行できます）。
          </p>
        )}
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field" style={{ maxWidth: 180 }}>
            <label className="pf-label" htmlFor="new-quarter-code">
              四半期区分
            </label>
            <select
              id="new-quarter-code"
              className="pf-input"
              value={newQuarterCode}
              onChange={(event) => handleSelectNewQuarterCode(event.target.value as QuarterCode)}
              disabled={isSubmitting}
            >
              {QUARTER_CONSTRAINTS.VALID_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}（{Quarter.expectedHalfYearType(code)}）
                </option>
              ))}
            </select>
          </div>
          <div className="pf-field" style={{ maxWidth: 140 }}>
            <label className="pf-label" htmlFor="new-quarter-half-year">
              期区分
            </label>
            <select
              id="new-quarter-half-year"
              className="pf-input"
              value={newHalfYearType}
              onChange={(event) => setNewHalfYearType(event.target.value as HalfYearType)}
              disabled={isSubmitting}
            >
              {QUARTER_CONSTRAINTS.VALID_HALF_YEAR_TYPES.map((halfYear) => (
                <option key={halfYear} value={halfYear}>
                  {halfYear}
                </option>
              ))}
            </select>
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-quarter-period-label">
              期間
            </label>
            <input
              id="new-quarter-period-label"
              className="pf-input"
              type="text"
              value={newPeriodLabel}
              onChange={(event) => setNewPeriodLabel(event.target.value)}
              placeholder="例: `YYYY` 年4月 ～ `YYYY` 年6月"
              maxLength={300}
              disabled={isSubmitting}
            />
          </div>
          <button className="pf-btn pf-btn-primary" type="submit" disabled={isSubmitting}>
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="四半期区分一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="quarter-search-keyword">
              検索（四半期区分・期区分・期間）
            </label>
            <input
              id="quarter-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: 3Q / 下期 / 10月）"
            />
          </div>
        </div>

        {confirmingDeleteQuarter && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              四半期区分 <strong>{confirmingDeleteQuarter.quarterCode}</strong>（
              {confirmingDeleteQuarter.halfYearType} / {confirmingDeleteQuarter.periodLabel}
              ）を削除してもよろしいですか？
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
                onClick={() => setConfirmingDeleteQuarter(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {quarters.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveSearch
              ? '登録された四半期区分がありません。'
              : '該当する四半期区分がありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th style={{ width: 120 }}>四半期区分</th>
                <th style={{ width: 140 }}>期区分</th>
                <th>期間</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {quarters.map((quarter) => {
                const isEditing = editingQuarterCode === quarter.quarterCode;
                return (
                  <tr key={quarter.quarterCode}>
                    <td className="pf-code">{quarter.quarterCode}</td>
                    <td>
                      {isEditing ? (
                        <select
                          aria-label={`${quarter.quarterCode} の期区分を編集`}
                          className="pf-input"
                          value={editingHalfYearType}
                          onChange={(event) =>
                            setEditingHalfYearType(event.target.value as HalfYearType)
                          }
                        >
                          {QUARTER_CONSTRAINTS.VALID_HALF_YEAR_TYPES.map((halfYear) => (
                            <option key={halfYear} value={halfYear}>
                              {halfYear}
                            </option>
                          ))}
                        </select>
                      ) : (
                        quarter.halfYearType
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${quarter.quarterCode} の期間を編集`}
                          className="pf-input"
                          type="text"
                          value={editingPeriodLabel}
                          onChange={(event) => setEditingPeriodLabel(event.target.value)}
                          maxLength={300}
                        />
                      ) : (
                        quarter.periodLabel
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
                              onClick={() => void handleSaveEdit(quarter.quarterCode)}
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
                              onClick={() => handleStartEdit(quarter)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(quarter)}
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
