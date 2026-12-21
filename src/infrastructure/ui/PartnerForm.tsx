import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { PartnerListQueryService } from '../../application/queries/PartnerListQueryService';
import { PartnerManagementService } from '../../application/services/PartnerManagementService';
import type { PartnerProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

/**
 * S03 発注先管理画面（Command 画面：Partner 単一集約のみ操作）
 */
export function PartnerForm() {
  const [partners, setPartners] = useState<readonly PartnerProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [newPartnerName, setNewPartnerName] = useState<string>('');
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState<string>('');
  const [confirmingDeletePartner, setConfirmingDeletePartner] = useState<PartnerProps | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getPartnerStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const queryService = useMemo(
    () => new PartnerListQueryService(RepositoryRegistry.getPartnerRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new PartnerManagementService(
        RepositoryRegistry.getPartnerRepository(),
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getOrderRepository(),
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
      setPartners(filteredItems);
      setStorageStatus(RepositoryRegistry.getPartnerStorageStatus());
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
        setPartners(filteredItems);
        setStorageStatus(RepositoryRegistry.getPartnerStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : '発注先一覧の読み込みに失敗しました。',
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
      const created = await commandService.register({ partnerName: newPartnerName });
      setNewPartnerName('');
      await refreshList(keyword);
      setSuccessMessage(`発注先 ${created.partnerId}（${created.partnerName}）を登録しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '発注先の登録に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (partner: PartnerProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeletePartner(null);
    setEditingPartnerId(partner.partnerId);
    setEditingPartnerName(partner.partnerName);
  };

  const handleCancelEdit = () => {
    setEditingPartnerId(null);
    setEditingPartnerName('');
  };

  const handleSaveEdit = async (partnerId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        partnerId,
        partnerName: editingPartnerName,
      });
      setEditingPartnerId(null);
      setEditingPartnerName('');
      await refreshList(keyword);
      setSuccessMessage(`発注先 ${updated.partnerId}（${updated.partnerName}）を更新しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '発注先の更新に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (partner: PartnerProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingPartnerId(null);
    setConfirmingDeletePartner(partner);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeletePartner) {
      return;
    }
    const target = confirmingDeletePartner;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({ partnerId: target.partnerId });
      setConfirmingDeletePartner(null);
      await refreshList(keyword);
      setSuccessMessage(`発注先 ${target.partnerId}（${target.partnerName}）を削除しました。`);
    } catch (error) {
      setConfirmingDeletePartner(null);
      setErrorMessage(error instanceof Error ? error.message : '発注先の削除に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveSearch = keyword.trim().length > 0;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S03: 発注先管理</h1>
          <p className="pf-subtitle">
            外注先（ビジネスパートナー）マスタを登録・検索・更新・削除します（IDは BP001〜BP999 で自動採番）。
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

      <section className="pf-card" aria-label="発注先新規登録">
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-partner-name">
              新規発注先名
            </label>
            <input
              id="new-partner-name"
              className="pf-input"
              type="text"
              value={newPartnerName}
              onChange={(event) => setNewPartnerName(event.target.value)}
              placeholder="例: Ａソフトウェア"
              maxLength={300}
            />
          </div>
          <button className="pf-btn pf-btn-primary" type="submit" disabled={isSubmitting}>
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="発注先一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="partner-search-keyword">
              検索（発注先ID・発注先名）
            </label>
            <input
              id="partner-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: BP001 / ソフトウェア）"
            />
          </div>
        </div>

        {confirmingDeletePartner && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              発注先 <strong>{confirmingDeletePartner.partnerId}</strong>（
              {confirmingDeletePartner.partnerName}）を削除してもよろしいですか？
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
                onClick={() => setConfirmingDeletePartner(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {partners.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveSearch
              ? '登録された発注先がありません。'
              : '該当する発注先がありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th style={{ width: 140 }}>発注先ID</th>
                <th>発注先名</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((partner) => {
                const isEditing = editingPartnerId === partner.partnerId;
                return (
                  <tr key={partner.partnerId}>
                    <td className="pf-code">{partner.partnerId}</td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${partner.partnerId} の発注先名を編集`}
                          className="pf-input"
                          type="text"
                          value={editingPartnerName}
                          onChange={(event) => setEditingPartnerName(event.target.value)}
                          maxLength={300}
                        />
                      ) : (
                        partner.partnerName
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
                              onClick={() => void handleSaveEdit(partner.partnerId)}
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
                              onClick={() => handleStartEdit(partner)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(partner)}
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
