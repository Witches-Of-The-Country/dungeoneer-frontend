import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';

export type TavernRole = 'BARKEEPER' | 'WAITER' | 'DRUNKARD';
export type TavernVisibility = 'PUBLIC' | 'PRIVATE';
export type MembershipStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ModerationStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED';

export type TavernHomebrewCategory =
  | 'spells'
  | 'feats'
  | 'items'
  | 'archetypes'
  | 'subclasses'
  | 'lineages'
  | 'backgrounds'
  | 'status-effects';

export interface TavernResponse {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  visibility: TavernVisibility;
  inviteCode: string | null;
  createdAt: string;
  updatedAt: string;
  myRole: TavernRole | null;
  myStatus: MembershipStatus | null;
  collaboratorCount: number;
}

export interface TavernMemberResponse {
  id: string;
  tavernId: string;
  userId: string;
  role: TavernRole;
  status: MembershipStatus;
  joinedAt: string;
  updatedAt: string;
}

export interface TavernHomebrewEntryResponse<T = Record<string, unknown>> {
  id: string;
  category: TavernHomebrewCategory | string;
  tavernId: string;
  authorId: string;
  moderationStatus: ModerationStatus;
  moduleTag: string | null;
  data: T;
}

export interface TavernPendingQueueResponse {
  spells: TavernHomebrewEntryResponse[];
  feats: TavernHomebrewEntryResponse[];
  items: TavernHomebrewEntryResponse[];
  archetypes: TavernHomebrewEntryResponse[];
  subclasses: TavernHomebrewEntryResponse[];
  lineages: TavernHomebrewEntryResponse[];
  backgrounds: TavernHomebrewEntryResponse[];
  statusEffects: TavernHomebrewEntryResponse[];
}

export interface CreateTavernPayload {
  name: string;
  description?: string;
  visibility: TavernVisibility;
}

export interface UpdateTavernPayload {
  id: string;
  name: string;
  description?: string;
  visibility: TavernVisibility;
}

export interface JoinTavernPayload {
  tavernId: string;
  inviteCode?: string;
}

export interface TavernCatalogParams {
  tavernIds: string[];
  category?: TavernHomebrewCategory;
  moduleTag?: string;
  q?: string;
  limit?: number;
}

export interface TavernHomebrewListParams {
  category?: TavernHomebrewCategory;
  moduleTag?: string;
  q?: string;
  limit?: number;
}

export const TAVERN_ROLE_LABELS: Record<TavernRole, string> = {
  BARKEEPER: 'Taberneiro',
  WAITER: 'Garçom',
  DRUNKARD: 'Bebum',
};

export const MODERATION_STATUS_LABELS: Record<ModerationStatus, string> = {
  DRAFT: 'Rascunho',
  PENDING: 'Aguardando aprovação',
  PUBLISHED: 'Publicado',
  REJECTED: 'Rejeitado',
};

export function canManageTavern(role: TavernRole | null | undefined, status: MembershipStatus | null | undefined): boolean {
  return status === 'APPROVED' && (role === 'BARKEEPER' || role === 'WAITER');
}

export function canDeleteTavern(role: TavernRole | null | undefined, status: MembershipStatus | null | undefined): boolean {
  return status === 'APPROVED' && role === 'BARKEEPER';
}

export function canUpdateTavernVisibility(
  role: TavernRole | null | undefined,
  status: MembershipStatus | null | undefined
): boolean {
  return status === 'APPROVED' && role === 'BARKEEPER';
}

export function canSubmitHomebrew(status: MembershipStatus | null | undefined): boolean {
  return status === 'APPROVED';
}

export function normalizeHomebrewCategoryForApi(category: string): TavernHomebrewCategory {
  if (category === 'classes') return 'archetypes';
  return category as TavernHomebrewCategory;
}

// --- Fetchers ---

export async function fetchPublicTaverns(): Promise<TavernResponse[]> {
  return apiFetch<TavernResponse[]>('/api/taverns');
}

export async function fetchMyTaverns(): Promise<TavernResponse[]> {
  return apiFetch<TavernResponse[]>('/api/taverns/my');
}

export async function fetchTavernById(id: string, inviteCode?: string): Promise<TavernResponse> {
  const qs = inviteCode ? `?inviteCode=${encodeURIComponent(inviteCode)}` : '';
  return apiFetch<TavernResponse>(`/api/taverns/${id}${qs}`);
}

export async function createTavern(payload: CreateTavernPayload): Promise<TavernResponse> {
  return apiFetch<TavernResponse>('/api/taverns', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTavern({ id, ...payload }: UpdateTavernPayload): Promise<TavernResponse> {
  return apiFetch<TavernResponse>(`/api/taverns/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function updateTavernVisibility({
  id,
  visibility,
}: {
  id: string;
  visibility: TavernVisibility;
}): Promise<TavernResponse> {
  return apiFetch<TavernResponse>(`/api/taverns/${id}/visibility`, {
    method: 'PATCH',
    body: JSON.stringify({ visibility }),
  });
}

export async function deleteTavern(id: string): Promise<void> {
  await apiFetch<void>(`/api/taverns/${id}`, { method: 'DELETE' });
}

export async function regenerateInviteCode(id: string): Promise<TavernResponse> {
  return apiFetch<TavernResponse>(`/api/taverns/${id}/invite-code/regenerate`, {
    method: 'POST',
  });
}

export async function joinTavern({ tavernId, inviteCode }: JoinTavernPayload): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>(`/api/taverns/${tavernId}/members/join`, {
    method: 'POST',
    suppressErrorToast: true,
    body: JSON.stringify(inviteCode ? { inviteCode } : {}),
  });
}

export async function joinTavernByCode(inviteCode: string): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>('/api/taverns/join', {
    method: 'POST',
    suppressErrorToast: true,
    body: JSON.stringify({ inviteCode }),
  });
}

export async function fetchTavernMembers(tavernId: string): Promise<TavernMemberResponse[]> {
  return apiFetch<TavernMemberResponse[]>(`/api/taverns/${tavernId}/members`);
}

export async function approveMember({ tavernId, memberId }: { tavernId: string; memberId: string }): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>(`/api/taverns/${tavernId}/members/${memberId}/approve`, {
    method: 'POST',
  });
}

export async function rejectMember({ tavernId, memberId }: { tavernId: string; memberId: string }): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>(`/api/taverns/${tavernId}/members/${memberId}/reject`, {
    method: 'POST',
  });
}

export async function promoteMember({ tavernId, memberId }: { tavernId: string; memberId: string }): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>(`/api/taverns/${tavernId}/members/${memberId}/promote`, {
    method: 'POST',
  });
}

export async function demoteMember({ tavernId, memberId }: { tavernId: string; memberId: string }): Promise<TavernMemberResponse> {
  return apiFetch<TavernMemberResponse>(`/api/taverns/${tavernId}/members/${memberId}/demote`, {
    method: 'POST',
  });
}

export async function removeMember({ tavernId, memberId }: { tavernId: string; memberId: string }): Promise<void> {
  await apiFetch<void>(`/api/taverns/${tavernId}/members/${memberId}`, {
    method: 'DELETE',
  });
}

export async function leaveTavern(tavernId: string): Promise<void> {
  await apiFetch<void>(`/api/taverns/${tavernId}/members/me`, {
    method: 'DELETE',
  });
}

export async function fetchTavernPendingQueue(tavernId: string): Promise<TavernPendingQueueResponse> {
  return apiFetch<TavernPendingQueueResponse>(`/api/taverns/${tavernId}/homebrew/pending`);
}

export async function approveHomebrewEntry({
  tavernId,
  category,
  entryId,
}: {
  tavernId: string;
  category: string;
  entryId: string;
}): Promise<TavernHomebrewEntryResponse> {
  const normalized = normalizeHomebrewCategoryForApi(category);
  return apiFetch<TavernHomebrewEntryResponse>(
    `/api/taverns/${tavernId}/homebrew/${normalized}/${entryId}/approve`,
    { method: 'POST' }
  );
}

export async function rejectHomebrewEntry({
  tavernId,
  category,
  entryId,
}: {
  tavernId: string;
  category: string;
  entryId: string;
}): Promise<TavernHomebrewEntryResponse> {
  const normalized = normalizeHomebrewCategoryForApi(category);
  return apiFetch<TavernHomebrewEntryResponse>(
    `/api/taverns/${tavernId}/homebrew/${normalized}/${entryId}/reject`,
    { method: 'POST' }
  );
}

export async function deleteTavernHomebrewEntry({
  tavernId,
  category,
  entryId,
}: {
  tavernId: string;
  category: string;
  entryId: string;
}): Promise<void> {
  const normalized = normalizeHomebrewCategoryForApi(category);
  await apiFetch<void>(`/api/taverns/${tavernId}/homebrew/${normalized}/${entryId}`, {
    method: 'DELETE',
  });
}

export async function fetchTavernHomebrew(
  tavernId: string,
  params: TavernHomebrewListParams = {}
): Promise<TavernHomebrewEntryResponse[]> {
  const search = new URLSearchParams();
  if (params.category) search.set('category', normalizeHomebrewCategoryForApi(params.category));
  if (params.moduleTag) search.set('moduleTag', params.moduleTag);
  if (params.q) search.set('q', params.q);
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch<TavernHomebrewEntryResponse[]>(
    `/api/taverns/${tavernId}/homebrew${qs ? `?${qs}` : ''}`
  );
}

export async function fetchTavernCatalog(
  params: TavernCatalogParams
): Promise<TavernHomebrewEntryResponse[]> {
  if (params.tavernIds.length === 0) return [];
  const search = new URLSearchParams();
  search.set('tavernIds', params.tavernIds.join(','));
  if (params.category) search.set('category', normalizeHomebrewCategoryForApi(params.category));
  if (params.moduleTag) search.set('moduleTag', params.moduleTag);
  if (params.q) search.set('q', params.q);
  if (params.limit) search.set('limit', String(params.limit));
  return apiFetch<TavernHomebrewEntryResponse[]>(`/api/taverns/homebrew/catalog?${search.toString()}`);
}

// --- TanStack Query Hooks ---

export function usePublicTaverns(enabled = true) {
  return useQuery({
    queryKey: ['taverns', 'public'],
    queryFn: fetchPublicTaverns,
    enabled,
  });
}

export function useMyTaverns(enabled = true) {
  return useQuery({
    queryKey: ['taverns', 'my'],
    queryFn: fetchMyTaverns,
    enabled,
  });
}

export function useTavern(id: string, inviteCode?: string) {
  return useQuery({
    queryKey: ['taverns', 'detail', id, inviteCode ?? ''],
    queryFn: () => fetchTavernById(id, inviteCode),
    enabled: Boolean(id),
  });
}

export function useCreateTavern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createTavern,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
    },
  });
}

export function useUpdateTavern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTavern,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', updated.id] });
    },
  });
}

export function useUpdateTavernVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateTavernVisibility,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', updated.id] });
    },
  });
}

export function useDeleteTavern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTavern,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
    },
  });
}

export function useRegenerateInviteCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: regenerateInviteCode,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', updated.id] });
    },
  });
}

export function useJoinTavern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: joinTavern,
    onSuccess: (_member, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', vars.tavernId] });
    },
  });
}

export function useJoinTavernByCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: joinTavernByCode,
    onSuccess: (member) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'public'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', member.tavernId] });
    },
  });
}

export function useTavernMembers(tavernId: string, enabled = true) {
  return useQuery({
    queryKey: ['taverns', 'members', tavernId],
    queryFn: () => fetchTavernMembers(tavernId),
    enabled: Boolean(tavernId) && enabled,
  });
}

export function useApproveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: approveMember,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'members', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', vars.tavernId] });
    },
  });
}

export function useRejectMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: rejectMember,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'members', vars.tavernId] });
    },
  });
}

export function usePromoteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: promoteMember,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'members', vars.tavernId] });
    },
  });
}

export function useDemoteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: demoteMember,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'members', vars.tavernId] });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeMember,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'members', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', vars.tavernId] });
    },
  });
}

export function useLeaveTavern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveTavern,
    onSuccess: (_res, tavernId) => {
      queryClient.invalidateQueries({ queryKey: ['taverns'] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'detail', tavernId] });
    },
  });
}

export function useTavernPendingQueue(tavernId: string, enabled = true) {
  return useQuery({
    queryKey: ['taverns', 'pending', tavernId],
    queryFn: () => fetchTavernPendingQueue(tavernId),
    enabled: Boolean(tavernId) && enabled,
  });
}

export function useApproveHomebrewEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: approveHomebrewEntry,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'pending', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'homebrew', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'catalog'] });
    },
  });
}

export function useRejectHomebrewEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: rejectHomebrewEntry,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'pending', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'homebrew', vars.tavernId] });
    },
  });
}

export function useDeleteTavernHomebrewEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTavernHomebrewEntry,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['taverns', 'pending', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'homebrew', vars.tavernId] });
      queryClient.invalidateQueries({ queryKey: ['taverns', 'catalog'] });
    },
  });
}

export function useTavernHomebrew(
  tavernId: string,
  params: TavernHomebrewListParams = {},
  enabled = true
) {
  return useQuery({
    queryKey: ['taverns', 'homebrew', tavernId, params],
    queryFn: () => fetchTavernHomebrew(tavernId, params),
    enabled: Boolean(tavernId) && enabled,
  });
}

export function useTavernCatalog(params: TavernCatalogParams, enabled = true) {
  return useQuery({
    queryKey: ['taverns', 'catalog', params],
    queryFn: () => fetchTavernCatalog(params),
    enabled: enabled && params.tavernIds.length > 0,
  });
}
