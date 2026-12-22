import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { MemberListQueryService } from '../../application/queries/MemberListQueryService';
import { PartnerListQueryService } from '../../application/queries/PartnerListQueryService';
import { MemberManagementService } from '../../application/services/MemberManagementService';
import type { MemberListItem } from '../../application/usecases';
import type { PartnerProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

/**
 * S04 要員管理画面（Command 画面：Member 単一集約のみ操作）
 * - 所属会社の選択肢取得には既存の PartnerListQueryService（読み取り専用）を再利用する
 * - Option C 準拠：登録後の要員IDおよび所属会社は変更不可（編集対象は氏名のみ）
 */
export function MemberForm() {
  const [members, setMembers] = useState<readonly MemberListItem[]>([]);
  const [partners, setPartners] = useState<readonly PartnerProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [filterPartnerId, setFilterPartnerId] = useState<string>('');
  const [newPartnerId, setNewPartnerId] = useState<string>('');
  const [newMemberName, setNewMemberName] = useState<string>('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingMemberName, setEditingMemberName] = useState<string>('');
  const [confirmingDeleteMember, setConfirmingDeleteMember] = useState<MemberListItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getMemberStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const memberQueryService = useMemo(
    () =>
      new MemberListQueryService(
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getPartnerRepository(),
      ),
    [],
  );
  const partnerQueryService = useMemo(
    () => new PartnerListQueryService(RepositoryRegistry.getPartnerRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new MemberManagementService(
        RepositoryRegistry.getMemberRepository(),
        RepositoryRegistry.getPartnerRepository(),
        RepositoryRegistry.getMemberMonthlyRateRepository(),
        RepositoryRegistry.getOrderDetailRepository(),
      ),
    [],
  );

  const refreshData = useCallback(
    async (searchWord: string, partnerFilter: string) => {
      const [allMembers, filteredMembers, partnerOptions] = await Promise.all([
        memberQueryService.list(),
        memberQueryService.list({ keyword: searchWord, partnerId: partnerFilter }),
        partnerQueryService.list(),
      ]);
      setTotalCount(allMembers.length);
      setMembers(filteredMembers);
      setPartners(partnerOptions);
      setStorageStatus(RepositoryRegistry.getMemberStorageStatus());
    },
    [memberQueryService, partnerQueryService],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [allMembers, filteredMembers, partnerOptions] = await Promise.all([
          memberQueryService.list(),
          memberQueryService.list({ keyword, partnerId: filterPartnerId }),
          partnerQueryService.list(),
        ]);
        if (!active) {
          return;
        }
        setTotalCount(allMembers.length);
        setMembers(filteredMembers);
        setPartners(partnerOptions);
        setStorageStatus(RepositoryRegistry.getMemberStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : '要員一覧の読み込みに失敗しました。',
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [keyword, filterPartnerId, memberQueryService, partnerQueryService]);

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newPartnerId.trim().length === 0) {
      setErrorMessage('所属会社を選択してください。');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await commandService.register({
        partnerId: newPartnerId,
        memberName: newMemberName,
      });
      setNewMemberName('');
      await refreshData(keyword, filterPartnerId);
      setSuccessMessage(`要員 ${created.memberId}（${created.memberName}）を登録しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '要員の登録に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (member: MemberListItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeleteMember(null);
    setEditingMemberId(member.memberId);
    setEditingMemberName(member.memberName);
  };

  const handleCancelEdit = () => {
    setEditingMemberId(null);
    setEditingMemberName('');
  };

  const handleSaveEdit = async (memberId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        memberId,
        memberName: editingMemberName,
      });
      setEditingMemberId(null);
      setEditingMemberName('');
      await refreshData(keyword, filterPartnerId);
      setSuccessMessage(`要員 ${updated.memberId}（${updated.memberName}）を更新しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '要員の更新に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (member: MemberListItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingMemberId(null);
    setConfirmingDeleteMember(member);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeleteMember) {
      return;
    }
    const target = confirmingDeleteMember;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({ memberId: target.memberId });
      setConfirmingDeleteMember(null);
      await refreshData(keyword, filterPartnerId);
      setSuccessMessage(`要員 ${target.memberId}（${target.memberName}）を削除しました。`);
    } catch (error) {
      setConfirmingDeleteMember(null);
      setErrorMessage(error instanceof Error ? error.message : '要員の削除に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasPartners = partners.length > 0;
  const hasActiveFilter = keyword.trim().length > 0 || filterPartnerId.trim().length > 0;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S04: 要員管理</h1>
          <p className="pf-subtitle">
            発注先に所属する外部要員マスタを登録・検索・更新・削除します（IDは MEM001〜MEM999 で自動採番）。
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

      <section className="pf-card" aria-label="要員新規登録">
        {!hasPartners && (
          <p className="pf-subtitle" style={{ marginBottom: 12 }}>
            発注先が登録されていません。先に S03（発注先管理）で発注先を登録してください。
          </p>
        )}
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-member-partner">
              所属会社
            </label>
            <select
              id="new-member-partner"
              className="pf-input"
              value={newPartnerId}
              onChange={(event) => setNewPartnerId(event.target.value)}
              disabled={!hasPartners || isSubmitting}
            >
              <option value="">所属会社を選択してください</option>
              {partners.map((partner) => (
                <option key={partner.partnerId} value={partner.partnerId}>
                  {partner.partnerId} / {partner.partnerName}
                </option>
              ))}
            </select>
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-member-name">
              氏名
            </label>
            <input
              id="new-member-name"
              className="pf-input"
              type="text"
              value={newMemberName}
              onChange={(event) => setNewMemberName(event.target.value)}
              placeholder="例: 坂本龍馬"
              maxLength={300}
              disabled={!hasPartners || isSubmitting}
            />
          </div>
          <button
            className="pf-btn pf-btn-primary"
            type="submit"
            disabled={!hasPartners || isSubmitting}
          >
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="要員一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="member-search-keyword">
              検索（要員ID・氏名・所属会社ID・発注先名）
            </label>
            <input
              id="member-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: MEM001 / 坂本 / BP001 / ソフトウェア）"
            />
          </div>
          <div className="pf-field" style={{ maxWidth: 280 }}>
            <label className="pf-label" htmlFor="member-partner-filter">
              所属会社フィルタ
            </label>
            <select
              id="member-partner-filter"
              className="pf-input"
              value={filterPartnerId}
              onChange={(event) => setFilterPartnerId(event.target.value)}
            >
              <option value="">すべての所属会社</option>
              {partners.map((partner) => (
                <option key={partner.partnerId} value={partner.partnerId}>
                  {partner.partnerId} / {partner.partnerName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {editingMemberId && (
          <p className="pf-subtitle" style={{ marginBottom: 12 }}>
            要員ID・所属会社は変更できません（所属会社を変更したい場合は、未使用の状態で削除のうえ再登録してください）。
          </p>
        )}

        {confirmingDeleteMember && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              要員 <strong>{confirmingDeleteMember.memberId}</strong>（
              {confirmingDeleteMember.memberName}）を削除してもよろしいですか？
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
                onClick={() => setConfirmingDeleteMember(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {members.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveFilter
              ? '登録された要員がありません。'
              : '該当する要員がありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th style={{ width: 120 }}>要員ID</th>
                <th style={{ width: 240 }}>所属会社</th>
                <th>氏名</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const isEditing = editingMemberId === member.memberId;
                return (
                  <tr key={member.memberId}>
                    <td className="pf-code">{member.memberId}</td>
                    <td>
                      {member.partnerId} / {member.partnerName}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${member.memberId} の氏名を編集`}
                          className="pf-input"
                          type="text"
                          value={editingMemberName}
                          onChange={(event) => setEditingMemberName(event.target.value)}
                          maxLength={300}
                        />
                      ) : (
                        member.memberName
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
                              onClick={() => void handleSaveEdit(member.memberId)}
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
                              onClick={() => handleStartEdit(member)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(member)}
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
