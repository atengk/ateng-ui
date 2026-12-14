/**
 * 安全重定向白名单清洗函数 sanitizeRedirectTarget 单元测试。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { describe, expect, it } from 'vitest';
import { sanitizeRedirectTarget } from '../src/routing';

describe('sanitizeRedirectTarget (站内安全重定向白名单清洗)', () => {
  it('应放行合法站内相对路径并完整保留 query 与 hash 参数', () => {
    expect(sanitizeRedirectTarget('/dashboard')).toBe('/dashboard');
    expect(sanitizeRedirectTarget('  /users/profile?tab=security&page=2#anchor-1  ')).toBe(
      '/users/profile?tab=security&page=2#anchor-1',
    );
    expect(sanitizeRedirectTarget('/search?q=%E4%B8%AD%E6%96%87#top')).toBe(
      '/search?q=%E4%B8%AD%E6%96%87#top',
    );
  });

  it('应拦截协议相对 URL、反斜杠混淆、控制字符与未授权外部域', () => {
    const attackVectors: Array<string | null | undefined> = [
      undefined,
      null,
      '',
      '   ',
      '//evil.com',
      '///evil.com/path',
      '/\\evil.com',
      '\\/evil.com',
      '\\\\evil.com\\share',
      '/.//evil.com',
      '/..//evil.com',
      'http://evil.com/login',
      'https://evil.com/phish?next=/',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      '/dashboard\r\nSet-Cookie: evil=1',
      '/dashboard\t?a=1',
      'evil.com/login',
    ];

    for (const vector of attackVectors) {
      expect(sanitizeRedirectTarget(vector)).toBe('/');
      expect(sanitizeRedirectTarget(vector, '/login')).toBe('/login');
    }
  });

  it('应在配置 allowedOrigins 时放行白名单跨站 URL，并拦截非白名单域与 @ 用户欺骗绕过', () => {
    const options = {
      allowedOrigins: ['https://app.example.com', 'https://console.example.com:8443'],
    };

    expect(
      sanitizeRedirectTarget('https://app.example.com/oauth/callback?code=123', '/', options),
    ).toBe('https://app.example.com/oauth/callback?code=123');
    expect(sanitizeRedirectTarget('https://console.example.com:8443/home#done', '/', options)).toBe(
      'https://console.example.com:8443/home#done',
    );

    // 非白名单源或端口不匹配
    expect(sanitizeRedirectTarget('https://evil.example.com/steal', '/safe', options)).toBe(
      '/safe',
    );
    expect(sanitizeRedirectTarget('https://console.example.com/home', '/safe', options)).toBe(
      '/safe',
    );

    // 拦截 userinfo (@) 钓鱼欺骗与非 http/https 协议
    expect(sanitizeRedirectTarget('https://app.example.com@evil.com/steal', '/safe', options)).toBe(
      '/safe',
    );
    expect(sanitizeRedirectTarget('ftp://app.example.com/file', '/safe', options)).toBe('/safe');
  });

  it('应严格按完整路径段边界校验 allowedPathPrefixes 与 allowRelative', () => {
    const options = {
      allowedPathPrefixes: ['/admin', '/reports'],
    };

    expect(sanitizeRedirectTarget('/admin', '/fallback', options)).toBe('/admin');
    expect(sanitizeRedirectTarget('/admin/users?id=1', '/fallback', options)).toBe(
      '/admin/users?id=1',
    );
    expect(sanitizeRedirectTarget('/reports/daily#summary', '/fallback', options)).toBe(
      '/reports/daily#summary',
    );

    // 拦截前缀碰撞 (/admin-evil) 与点段路径穿越 (/admin/../secret)
    expect(sanitizeRedirectTarget('/admin-evil', '/fallback', options)).toBe('/fallback');
    expect(sanitizeRedirectTarget('/admin/../secret', '/fallback', options)).toBe('/fallback');
    expect(sanitizeRedirectTarget('/public/home', '/fallback', options)).toBe('/fallback');

    // 点段折叠后命中白名单时应返回规范化路径而非含 .. 的原始字符串
    expect(sanitizeRedirectTarget('/public/../admin?x=1#h', '/fallback', options)).toBe(
      '/admin?x=1#h',
    );

    // allowRelative: false 时拒绝相对路径，仅允许白名单 origin
    expect(
      sanitizeRedirectTarget('/admin', '/fallback', {
        allowRelative: false,
        allowedOrigins: ['https://app.example.com'],
      }),
    ).toBe('/fallback');
    expect(
      sanitizeRedirectTarget('https://app.example.com/admin/panel', '/fallback', {
        allowRelative: false,
        allowedOrigins: ['https://app.example.com'],
        allowedPathPrefixes: ['/admin'],
      }),
    ).toBe('https://app.example.com/admin/panel');
  });

  it('应对 fallback 本身执行安全校验，防止不安全兜底地址引发开放重定向', () => {
    expect(sanitizeRedirectTarget('//evil.com', '//attacker.com')).toBe('/');
    expect(sanitizeRedirectTarget('//evil.com', '/\\attacker.com')).toBe('/');
    expect(sanitizeRedirectTarget('//evil.com', 'javascript:alert(1)')).toBe('/');
    expect(sanitizeRedirectTarget('//evil.com', 'https://evil.com/phish')).toBe('/');

    expect(sanitizeRedirectTarget('//evil.com', '/login?from=sso#top')).toBe('/login?from=sso#top');
    expect(
      sanitizeRedirectTarget('//evil.com', 'https://app.example.com/login', {
        allowedOrigins: ['https://app.example.com'],
      }),
    ).toBe('https://app.example.com/login');
  });
});
