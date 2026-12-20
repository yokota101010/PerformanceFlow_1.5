export type StorageMode = 'localStorage' | 'inMemoryFallback';

export interface StorageStatus {
  readonly mode: StorageMode;
  readonly warningMessage: string | null;
}

export const INITIAL_STORAGE_STATUS: StorageStatus = {
  mode: 'localStorage',
  warningMessage: null,
};
