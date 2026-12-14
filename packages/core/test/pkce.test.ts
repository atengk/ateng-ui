/**
 * WebCrypto OAuth2 / OIDC PKCE 与随机 State 工具单元测试。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OAUTH_STATE_BYTES,
  DEFAULT_PKCE_VERIFIER_BYTES,
  deriveS256CodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
} from '../src/auth';

const BASE64URL_UNPADDED_REGEX = /^[A-Za-z0-9\-_]+$/;

describe('OAuth2 PKCE & State WebCrypto Utilities', () => {
  it('generateCodeVerifier 默认应输出 43 位无填充 Base64URL 并满足熵长度校验', () => {
    expect(DEFAULT_PKCE_VERIFIER_BYTES).toBe(32);

    const v1 = generateCodeVerifier();
    const v2 = generateCodeVerifier();

    expect(v1).toHaveLength(43);
    expect(v1).toMatch(BASE64URL_UNPADDED_REGEX);
    expect(v1).not.toMatch(/[+/=]/);
    expect(v1).not.toBe(v2);

    // 96 字节编码后刚好为 RFC 7636 上限 128 位字符
    const maxVerifier = generateCodeVerifier(96);
    expect(maxVerifier).toHaveLength(128);
    expect(maxVerifier).toMatch(BASE64URL_UNPADDED_REGEX);

    expect(() => generateCodeVerifier(31)).toThrow(RangeError);
    expect(() => generateCodeVerifier(97)).toThrow(RangeError);
    expect(() => generateCodeVerifier(32.5)).toThrow(RangeError);
  });

  it('deriveS256CodeChallenge 应精确对齐 RFC 7636 Appendix B 标准测试向量', async () => {
    // RFC 7636 Appendix B 标准示例向量
    const rfcVerifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const expectedChallenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

    const challenge = await deriveS256CodeChallenge(rfcVerifier);
    expect(challenge).toBe(expectedChallenge);
    expect(challenge).not.toMatch(/[+/=]/);

    // 与随机生成 verifier 联动也必须输出 43 位无填充 Base64URL
    const dynamicVerifier = generateCodeVerifier();
    const dynamicChallenge = await deriveS256CodeChallenge(dynamicVerifier);
    expect(dynamicChallenge).toHaveLength(43);
    expect(dynamicChallenge).toMatch(BASE64URL_UNPADDED_REGEX);
  });

  it('deriveS256CodeChallenge 应对非法字符集或越界长度快速失败', async () => {
    await expect(deriveS256CodeChallenge('too_short')).rejects.toThrow(RangeError);
    await expect(deriveS256CodeChallenge('a'.repeat(129))).rejects.toThrow(RangeError);
    await expect(deriveS256CodeChallenge(`${'a'.repeat(42)}=`)).rejects.toThrow(RangeError);
    await expect(deriveS256CodeChallenge(`${'a'.repeat(42)} `)).rejects.toThrow(RangeError);
  });

  it('generateOAuthState 应生成唯一无填充 Base64URL 随机 state 并校验字节边界', () => {
    expect(DEFAULT_OAUTH_STATE_BYTES).toBe(32);

    const s1 = generateOAuthState();
    const s2 = generateOAuthState();

    expect(s1).toHaveLength(43);
    expect(s1).toMatch(BASE64URL_UNPADDED_REGEX);
    expect(s1).not.toBe(s2);

    const shortState = generateOAuthState(16);
    expect(shortState).toHaveLength(22);
    expect(shortState).toMatch(BASE64URL_UNPADDED_REGEX);

    expect(() => generateOAuthState(15)).toThrow(RangeError);
    expect(() => generateOAuthState(129)).toThrow(RangeError);
    expect(() => generateOAuthState(16.2)).toThrow(RangeError);
  });
});
