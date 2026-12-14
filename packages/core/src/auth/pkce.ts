/**
 * 基于浏览器原生 WebCrypto 的 OAuth2 / OIDC PKCE 与随机 State 生成工具。
 *
 * 严格遵循 RFC 7636 规范输出无填充 Base64URL 字符串，零第三方加密库依赖。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { bytesToBase64, getWebCrypto, sha256Bytes, utf8ToBytes } from '../security/crypto-utils';

/** 默认 PKCE code_verifier 随机字节数（32 字节 ➔ 43 位无填充 Base64URL）。 */
export const DEFAULT_PKCE_VERIFIER_BYTES: number = 32;

/** 默认 OAuth2 state 随机字节数（32 字节 ➔ 43 位无填充 Base64URL）。 */
export const DEFAULT_OAUTH_STATE_BYTES: number = 32;

const RFC7636_VERIFIER_REGEX = /^[A-Za-z0-9\-._~]{43,128}$/;

/**
 * 将字节数组编码为严格无填充 Base64URL 字符串。
 */
function encodeBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * 使用原生 `crypto.getRandomValues` 生成密码学安全的 OAuth2 PKCE `code_verifier`。
 *
 * @param byteLength 随机熵字节长度（必须为 32~96 之间的整数，对应 43~128 位 Base64URL 字符），默认 32
 * @returns 严格符合 RFC 7636 的无填充 Base64URL `code_verifier` 字符串
 */
export function generateCodeVerifier(byteLength: number = DEFAULT_PKCE_VERIFIER_BYTES): string {
  if (!Number.isInteger(byteLength) || byteLength < 32 || byteLength > 96) {
    throw new RangeError('PKCE code_verifier byteLength must be an integer between 32 and 96');
  }
  const randomBytes = new Uint8Array(byteLength);
  getWebCrypto().getRandomValues(randomBytes);
  return encodeBase64Url(randomBytes);
}

/**
 * 使用原生 WebCrypto `crypto.subtle.digest('SHA-256', ...)` 派生 PKCE S256 `code_challenge`。
 *
 * 计算公式：`BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))`（无填充 `=`）。
 *
 * @param codeVerifier 符合 RFC 7636 Section 4.1 字符集（43~128 位）的 `code_verifier`
 * @returns 无填充 Base64URL 格式的 `code_challenge`
 */
export async function deriveS256CodeChallenge(codeVerifier: string): Promise<string> {
  if (typeof codeVerifier !== 'string') {
    throw new TypeError('PKCE code_verifier must be a string');
  }
  if (!RFC7636_VERIFIER_REGEX.test(codeVerifier)) {
    throw new RangeError('PKCE code_verifier must be 43-128 characters matching [A-Za-z0-9-._~]');
  }
  const digestBytes = await sha256Bytes(utf8ToBytes(codeVerifier));
  return encodeBase64Url(digestBytes);
}

/**
 * 使用原生 `crypto.getRandomValues` 生成防 CSRF 攻击的 OAuth2 / OIDC `state` 参数。
 *
 * @param byteLength 随机熵字节长度（必须为 16~128 之间的整数），默认 32
 * @returns 无填充 Base64URL 随机 `state` 字符串
 */
export function generateOAuthState(byteLength: number = DEFAULT_OAUTH_STATE_BYTES): string {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new RangeError('OAuth state byteLength must be an integer between 16 and 128');
  }
  const randomBytes = new Uint8Array(byteLength);
  getWebCrypto().getRandomValues(randomBytes);
  return encodeBase64Url(randomBytes);
}
