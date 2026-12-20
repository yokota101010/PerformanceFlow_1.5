import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ProjectListQueryService } from '../../application/queries/ProjectListQueryService';
import { ProjectManagementService } from '../../application/services/ProjectManagementService';
import type { ProjectProps } from '../../domain/models';
import { RepositoryRegistry } from '../persistence/RepositoryRegistry';
import type { StorageStatus } from '../persistence/StorageStatus';

/**
 * S01 プロジェクト管理画面（Command 画面：Project 単一集約のみ操作）
 */
export function ProjectForm() {
  const [projects, setProjects] = useState<readonly ProjectProps[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [keyword, setKeyword] = useState<string>('');
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectName, setEditingProjectName] = useState<string>('');
  const [confirmingDeleteProject, setConfirmingDeleteProject] = useState<ProjectProps | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() =>
    RepositoryRegistry.getStorageStatus(),
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const queryService = useMemo(
    () => new ProjectListQueryService(RepositoryRegistry.getProjectRepository()),
    [],
  );
  const commandService = useMemo(
    () =>
      new ProjectManagementService(
        RepositoryRegistry.getProjectRepository(),
        RepositoryRegistry.getMatterRepository(),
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
      setProjects(filteredItems);
      setStorageStatus(RepositoryRegistry.getStorageStatus());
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
        setProjects(filteredItems);
        setStorageStatus(RepositoryRegistry.getStorageStatus());
      } catch (error) {
        if (!active) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : 'プロジェクト一覧の読み込みに失敗しました。',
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
      const created = await commandService.register({ projectName: newProjectName });
      setNewProjectName('');
      await refreshList(keyword);
      setSuccessMessage(`プロジェクト ${created.projectId}（${created.projectName}）を登録しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'プロジェクトの登録に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (project: ProjectProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingDeleteProject(null);
    setEditingProjectId(project.projectId);
    setEditingProjectName(project.projectName);
  };

  const handleCancelEdit = () => {
    setEditingProjectId(null);
    setEditingProjectName('');
  };

  const handleSaveEdit = async (projectId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const updated = await commandService.update({
        projectId,
        projectName: editingProjectName,
      });
      setEditingProjectId(null);
      setEditingProjectName('');
      await refreshList(keyword);
      setSuccessMessage(`プロジェクト ${updated.projectId}（${updated.projectName}）を更新しました。`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'プロジェクトの更新に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestDelete = (project: ProjectProps) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingProjectId(null);
    setConfirmingDeleteProject(project);
  };

  const handleConfirmDelete = async () => {
    if (!confirmingDeleteProject) {
      return;
    }
    const target = confirmingDeleteProject;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      await commandService.delete({ projectId: target.projectId });
      setConfirmingDeleteProject(null);
      await refreshList(keyword);
      setSuccessMessage(`プロジェクト ${target.projectId}（${target.projectName}）を削除しました。`);
    } catch (error) {
      setConfirmingDeleteProject(null);
      setErrorMessage(error instanceof Error ? error.message : 'プロジェクトの削除に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveSearch = keyword.trim().length > 0;

  return (
    <main className="pf-container">
      <div className="pf-header">
        <div>
          <h1 className="pf-title">S01: プロジェクト管理</h1>
          <p className="pf-subtitle">
            最上位のプロジェクトマスタを登録・検索・更新・削除します（IDは PJ001〜PJ999 で自動採番）。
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

      <section className="pf-card" aria-label="プロジェクト新規登録">
        <form className="pf-form-row" onSubmit={(event) => void handleRegister(event)}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="new-project-name">
              新規プロジェクト名
            </label>
            <input
              id="new-project-name"
              className="pf-input"
              type="text"
              value={newProjectName}
              onChange={(event) => setNewProjectName(event.target.value)}
              placeholder="例: 次世代基幹システム刷新プロジェクト"
              maxLength={300}
            />
          </div>
          <button className="pf-btn pf-btn-primary" type="submit" disabled={isSubmitting}>
            登録
          </button>
        </form>
      </section>

      <section className="pf-card" aria-label="プロジェクト一覧">
        <div className="pf-form-row" style={{ marginBottom: 16 }}>
          <div className="pf-field">
            <label className="pf-label" htmlFor="project-search-keyword">
              検索（プロジェクトID・プロジェクト名）
            </label>
            <input
              id="project-search-keyword"
              className="pf-input"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="キーワードで絞り込み（例: PJ001 / 基幹）"
            />
          </div>
        </div>

        {confirmingDeleteProject && (
          <div className="pf-confirm-box" role="region" aria-label="削除確認">
            <span>
              プロジェクト <strong>{confirmingDeleteProject.projectId}</strong>（
              {confirmingDeleteProject.projectName}）を削除してもよろしいですか？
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
                onClick={() => setConfirmingDeleteProject(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {projects.length === 0 ? (
          <p className="pf-empty">
            {totalCount === 0 || !hasActiveSearch
              ? '登録されたプロジェクトがありません。'
              : '該当するプロジェクトがありません。'}
          </p>
        ) : (
          <table className="pf-table">
            <thead>
              <tr>
                <th style={{ width: 140 }}>プロジェクトID</th>
                <th>プロジェクト名</th>
                <th style={{ width: 200 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => {
                const isEditing = editingProjectId === project.projectId;
                return (
                  <tr key={project.projectId}>
                    <td className="pf-code">{project.projectId}</td>
                    <td>
                      {isEditing ? (
                        <input
                          aria-label={`${project.projectId} のプロジェクト名を編集`}
                          className="pf-input"
                          type="text"
                          value={editingProjectName}
                          onChange={(event) => setEditingProjectName(event.target.value)}
                          maxLength={300}
                        />
                      ) : (
                        project.projectName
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
                              onClick={() => void handleSaveEdit(project.projectId)}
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
                              onClick={() => handleStartEdit(project)}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              className="pf-btn pf-btn-danger"
                              disabled={isSubmitting}
                              onClick={() => handleRequestDelete(project)}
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
