# Phase 0 技術決定・リサーチ記録: 要員管理 (S04)

**Feature**: `004-member-management` (`S04` 要員管理) | **Date**: 2026-12-22

本ドキュメントは、S04（要員管理）の実装計画における主要な設計判断・根拠・却下した代替案を記録する。すべての未確定事項は `/speckit-clarify` および既存アーキテクチャ（`S01`〜`S03`）との整合確認により解決済みである。

---

## 決定 1: 登録済み要員の `所属会社ID`（`partnerId`）不変性の構造的保証

- **Decision**: `/speckit-clarify` の決定（Option C）に従い、`Member` 登録後は `memberId` と同様に `partnerId` も完全不変とする。`Member` クラスには `withMemberName(newName)` のみを提供し、`UpdateMemberCommand` は `{ memberId, memberName }` のみを受け取る型契約とする。編集 UI（`MemberForm.tsx`）でも `要員ID` と `所属会社` を読み取り専用表示とする。
- **Rationale**:
  - `domain-model.md` の `注文明細` 相関制約（`要員.所属会社ID = 発注先ID`）の事後破壊を、実行時チェックに頼るだけでなくドメインモデルと型契約の構造レベルで根本的に防止できる。
  - 所属会社を誤って登録した場合も、未使用状態（単価履歴・注文明細ともに0件）であれば削除して再登録できるため業務運用上の支障がない。
- **Alternatives considered**:
  - *注文明細 0 件時のみ変更許可（Option A）*: 更新時にも `OrderDetailRepository` 参照および FK 再検証が必要になり、状態遷移と UI の複雑さが増すため却下（ユーザー明示選択により不採用）。
  - *単価履歴・注文明細ともに 0 件時のみ変更許可（Option B）*: 同上の理由により不採用。

---

## 決定 2: 既存 `MemberRepository` の後方互換拡張

- **Decision**: S03 で参照専用として作成した `src/domain/repositories/MemberRepository.ts`、および `InMemoryMemberRepository` / `LocalStorageMemberRepository` をそのまま完全 CRUD リポジトリ（`nextIdentity`, `findAll`, `findById`, `save`, `delete`, `getLastSequence`, `getStorageStatus`）へ拡張する。S03 向けの `existsByPartnerId` / `findByPartnerId` は既存シグネチャのまま維持する。
- **Rationale**:
  - `crud-matrix.md` 上、`S03` と `S04` は同一の `Member` 集約（および同一 LocalStorage キー `performanceflow:members`）を参照・操作するため、リポジトリを単一実装へ統合することでデータ不整合と重複実装を排除できる。
  - `LocalStorageMemberRepository` のロード処理で、S03 時代の `lastSequence` を持たない保存ペイロード（`{ version: 1, items }`）を読み込んだ場合も `items` 内の `MEMnnn` 最大番号から `lastSequence` を自動補完する設計とし、既存データとの後方互換性を完全に保つ。
- **Alternatives considered**:
  - *S04 専用の別リポジトリ（例：`MemberCrudRepository`）を新設する*: 同一 LocalStorage キーを2つのリポジトリが扱うことになり、キャッシュ不整合や憲法2.1の「操作の一元管理」に反するため却下。

---

## 決定 3: 新規登録時の FK 存在検証のドメイン層カプセル化

- **Decision**: 新規登録時の所属会社（`Partner`）存在検証は、`MemberManagementService` が `PartnerRepository.findById(partnerId)` で参照結果を取得したうえで、`Member.validatePartnerExists(partnerId, existingPartner)` を呼び出してドメイン層内で検証・例外送出（`MEMBER_ERROR_CODES.PARTNER_NOT_FOUND`）を行う。
- **Rationale**:
  - 憲法 2.1 節「複数集約の境界にまたがるビジネスルールはアプリケーション層で直接検証せず、外部データを引数として受け取るドメインエンティティのメソッドまたはドメインサービスへカプセル化する」に厳格に準拠するため。
  - これにより、`Member.test.ts` の単体テストで FK 不在エラーの振る舞いを独立検証できる。
- **Alternatives considered**:
  - *`MemberManagementService` 内で直接 `if (!partner) throw ...` と記述する*: 憲法のドメインロジックカプセル化原則に違反するため却下。

---

## 決定 4: 一覧への発注先名結合および所属会社選択肢の取得責務分離

- **Decision**:
  - 要員一覧（`MemberListQueryService.list(criteria)`）は、`MemberRepository.findAll()` と `PartnerRepository.findAll()` を読み取り専用で取得し、`Map<partnerId, partnerName>` で各要員に `partnerName` を結合した `MemberListItem` を返却する。万一参照先 `Partner` がストレージ上に見つからない場合はフォールバック表記（`（未登録の発注先）`）で安全に表示する。
  - UI（`MemberForm.tsx`）の所属会社プルダウンおよび所属会社フィルタ用の発注先一覧は、S03 で構築済みの既存 `PartnerListQuery`（`PartnerListQueryService`）をそのまま注入・再利用する。
- **Rationale**:
  - 既存 `PartnerListQuery` の再利用により重複コードを排除し、Query 間の単一責務を維持できる。
  - 一覧取得時のフィルタリング（キーワード部分一致 4 項目＋所属会社 ID フィルタの AND 条件）は `Member.matchesCriteria(...)` に集約し、ビジネスロジックの分散を防ぐ。
- **Alternatives considered**:
  - *`MemberListQuery` に `listPartners()` メソッドを追加する*: `PartnerListQuery` と責務が重複するため却下。
  - *UI 側で全要員と全発注先を個別に結合・フィルタリングする*: 検索ロジックが UI に漏洩し、QueryService 単体での自動検証が困難になるため却下。

---

## 決定 5: 削除時 2 参照先（`MemberMonthlyRate`・`OrderDetail`）の参照専用リポジトリ整備

- **Decision**: S07・S11 に先行して、`MemberMonthlyRateRepository` と `OrderDetailRepository` を参照専用インターフェース（`existsByMemberId`, `findByMemberId`）として新設し、`InMemory*` / `LocalStorage*` 実装を `RepositoryRegistry` へ一元登録する。保存キーは `performanceflow:member-monthly-rates` および `performanceflow:order-details` とする。
- **Rationale**:
  - S02（`EmployeeHourlyRate` / `MonthlyEmployeeWorkHours`）および S03（`Member` / `Order`）で実証済みの段階的拡張パターンと完全に一貫しており、S07・S11 実装時にそのまま書き込みメソッドを追加できる。
  - 論理従属カラム（`MemberMonthlyRate.effectiveEndDate`、`OrderDetail.orderUnitPrice` / `yearMonth` / `partnerId` / `orderAmount`）は型定義・永続化・Seed Data から完全に除外し、憲法 2.2 節の属性区分ルールを厳守する。
- **Alternatives considered**:
  - *削除参照チェックをモック関数だけで済ませる*: `RepositoryRegistry` による統一管理と Dev Portal での Seed Data 投入・削除拒否の実動作確認ができなくなるため却下。
