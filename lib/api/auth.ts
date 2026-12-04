import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, AUTH_TOKEN_KEY, AUTH_USER_KEY, setTokenProvider } from './client';

export interface UserSummary {
  id: string;
  nickname: string;
  avatarUrl?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  nickname: string;
  birthdate?: string;
  roles?: string[];
  avatarUrl?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType?: string;
  expiresIn?: number;
  user: UserProfile;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  nickname: string;
  birthdate: string;
  password: string;
  roles?: string[];
}

export interface PublicKeyResponse {
  publicKey: string;
  algorithm: string;
  hash: string;
}

let inMemoryToken: string | null = null;
let cachedPublicKey: CryptoKey | null = null;
let authSessionEpoch = 0;

export function getAuthSessionEpoch(): number {
  return authSessionEpoch;
}

export function navigateTo(url: string): void {
  if (typeof window !== 'undefined') {
    window.location.assign(url);
  }
}

function setCookie(name: string, value: string, days = 7) {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function deleteCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT;`;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64.replace(/\s+/g, ''));
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function fetchPublicKey(): Promise<CryptoKey | null> {
  if (cachedPublicKey) return cachedPublicKey;
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    const res = await apiFetch<PublicKeyResponse>('/api/auth/public-key', { skipAuth: true });
    if (!res?.publicKey) return null;
    const der = base64ToArrayBuffer(res.publicKey);
    cachedPublicKey = await window.crypto.subtle.importKey(
      'spki',
      der,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt']
    );
    return cachedPublicKey;
  } catch (err) {
    console.warn('Failed to fetch public key for password encryption:', err);
    return null;
  }
}

export async function encryptPassword(plainPassword: string): Promise<string> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return plainPassword;
  }
  try {
    const key = await fetchPublicKey();
    if (!key) return plainPassword;
    const encoded = new TextEncoder().encode(plainPassword);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: 'RSA-OAEP' },
      key,
      encoded
    );
    return `rsa:${arrayBufferToBase64(encryptedBuffer)}`;
  } catch (err) {
    console.warn('RSA-OAEP encryption failed, sending raw credentials:', err);
    return plainPassword;
  }
}

export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function persistAuthSession(data: AuthResponse) {
  if (typeof window === 'undefined') return;
  authSessionEpoch += 1;
  inMemoryToken = data.accessToken;
  const userJson = JSON.stringify(data.user);

  // Persist JWT token in localStorage and lightweight JS fallback cookie
  // (avoid writing backend-owned HttpOnly dungeoneer_auth_token via document.cookie)
  window.localStorage.setItem(AUTH_TOKEN_KEY, data.accessToken);
  window.localStorage.setItem('dungeoneer_token', data.accessToken);
  setCookie('dungeoneer_token', data.accessToken);

  // Persist user profile in localStorage only (avoid >4KB cookies with base64 avatars)
  window.localStorage.setItem(AUTH_USER_KEY, userJson);
  window.localStorage.setItem('dungeoneer_user', userJson);
  deleteCookie(AUTH_USER_KEY);
  deleteCookie('dungeoneer_user');

  window.dispatchEvent(new Event('auth-state-change'));
}

export async function login(credentials: LoginCredentials): Promise<AuthResponse> {
  const encryptedPassword = await encryptPassword(credentials.password);
  const data = await apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: credentials.email,
      password: encryptedPassword,
    }),
    skipAuth: true,
  });
  persistAuthSession(data);
  return data;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  return login({ email, password });
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  const encryptedPassword = await encryptPassword(payload.password);
  const data = await apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      password: encryptedPassword,
    }),
    skipAuth: true,
  });
  persistAuthSession(data);
  return data;
}

export async function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  return register(payload);
}

export function getToken(): string | null {
  if (inMemoryToken) {
    if (isTokenExpired(inMemoryToken)) {
      inMemoryToken = null;
    } else {
      return inMemoryToken;
    }
  }
  if (typeof window === 'undefined') return null;
  const candidates = [
    getCookie('dungeoneer_token'),
    window.localStorage.getItem(AUTH_TOKEN_KEY),
    window.localStorage.getItem('dungeoneer_token'),
    getCookie(AUTH_TOKEN_KEY),
  ];
  const validToken = candidates.find((t) => t && !isTokenExpired(t)) ?? null;
  if (!validToken) {
    inMemoryToken = null;
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem('dungeoneer_token');
    deleteCookie('dungeoneer_token');
    return null;
  }
  inMemoryToken = validToken;
  return validToken;
}

export const getAccessToken = getToken;
export const getStoredToken = getToken;

if (typeof window !== 'undefined') {
  setTokenProvider(getAccessToken);
}

export function getUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const userStr =
    window.localStorage.getItem(AUTH_USER_KEY) ||
    window.localStorage.getItem('dungeoneer_user') ||
    getCookie(AUTH_USER_KEY) ||
    getCookie('dungeoneer_user');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr) as UserProfile;
  } catch {
    return null;
  }
}

export const getStoredUser = getUser;

export async function selfPromoteToDm(): Promise<AuthResponse> {
  const response = await apiFetch<AuthResponse>('/api/auth/me/roles/promote-dm', {
    method: 'POST',
  });
  persistAuthSession(response);
  return response;
}

export async function toggleDmRole(): Promise<AuthResponse> {
  const response = await apiFetch<AuthResponse>('/api/auth/me/roles/toggle-dm', {
    method: 'POST',
  });
  persistAuthSession(response);
  return response;
}

export async function updateAvatar(avatarUrl: string): Promise<UserProfile> {
  const response = await apiFetch<UserProfile>('/api/auth/me/avatar', {
    method: 'PUT',
    body: JSON.stringify({ avatarUrl }),
  });
  const storedUser = getUser();
  if (storedUser && typeof window !== 'undefined') {
    const updated = { ...storedUser, avatarUrl: response.avatarUrl };
    window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('auth-state-change'));
  }
  return response;
}

export async function logout(): Promise<void> {
  authSessionEpoch += 1;
  inMemoryToken = null;

  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem('dungeoneer_token');
    window.localStorage.removeItem(AUTH_USER_KEY);
    window.localStorage.removeItem('dungeoneer_user');

    deleteCookie('dungeoneer_token');
    deleteCookie(AUTH_USER_KEY);
    deleteCookie('dungeoneer_user');

    window.dispatchEvent(new Event('auth-state-change'));
  }

  try {
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      skipAuth: true,
      keepalive: true,
      suppressErrorToast: true,
    });
  } catch {
    // Ignore network error on logout; local session is already cleared
  }
}

export const clearAuth = logout;

export async function fetchUserSummaries(ids: string[]): Promise<UserSummary[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];
  const params = new URLSearchParams();
  uniqueIds.forEach((id) => params.append('ids', id));
  return apiFetch<UserSummary[]>(`/api/auth/users/summaries?${params.toString()}`, {
    suppressErrorToast: true,
  });
}

export function useUserSummaries(userIds: string[]) {
  const sortedKey = useMemo(
    () => Array.from(new Set(userIds.filter(Boolean))).sort(),
    [userIds]
  );

  const query = useQuery({
    queryKey: ['auth', 'user-summaries', sortedKey],
    queryFn: () => fetchUserSummaries(sortedKey),
    enabled: sortedKey.length > 0,
    staleTime: 1000 * 60 * 5,
  });

  const usersById = useMemo(() => {
    const map = new Map<string, UserSummary>();
    const current = getStoredUser();
    if (current?.id) {
      map.set(current.id, {
        id: current.id,
        nickname: current.nickname,
        avatarUrl: current.avatarUrl,
      });
    }
    (query.data ?? []).forEach((u) => {
      map.set(u.id, u);
    });
    return map;
  }, [query.data]);

  return { ...query, usersById };
}
