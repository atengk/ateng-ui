/**
 * @atengk/core 纯 TS 模板变量占位符工具域单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { describe, it, expect } from 'vitest';
import {
  BusinessException,
  parseTemplateVariables,
  validateTemplateVariables,
  insertVariableAtCursor,
  formatTemplatePlaceholder,
  findNestedTemplatePaths,
} from '../src';

describe('@atengk/core template 变量占位符工具域测试', () => {
  it('parseTemplateVariables 默认提取去重扁平 ${var} 占位符并保序', () => {
    expect(parseTemplateVariables(null)).toEqual([]);
    expect(parseTemplateVariables(undefined)).toEqual([]);
    expect(parseTemplateVariables('')).toEqual([]);

    const tpl =
      '您好 ${userName}，您的验证码是 ${code}，有效期 ${minutes} 分钟。请勿泄露 ${code}。';
    expect(parseTemplateVariables(tpl)).toEqual(['userName', 'code', 'minutes']);
  });

  it('parseTemplateVariables 兼容扩展占位符语法并默认禁止 . 嵌套反射路径', () => {
    expect(parseTemplateVariables('Hello {{ user }}, code={{ code }}', 'double-brace')).toEqual([
      'user',
      'code',
    ]);
    expect(parseTemplateVariables('Hi {name}, id={order_id}', 'single-brace')).toEqual([
      'name',
      'order_id',
    ]);
    expect(parseTemplateVariables('Hi <%= token %>', { prefix: '<%=', suffix: '%>' })).toEqual([
      'token',
    ]);

    // 默认禁止 . 嵌套路径提取
    expect(parseTemplateVariables('User ${user.profile.name} and ${code}')).toEqual(['code']);
    expect(findNestedTemplatePaths('User ${user.profile.name} and ${a.b}')).toEqual([
      'user.profile.name',
      'a.b',
    ]);

    // 显式要求遇到嵌套路径立即抛 BusinessException
    expect(() => parseTemplateVariables('Hi ${user.name}', { throwOnNestedPath: true })).toThrow(
      BusinessException,
    );

    // 显式开启 allowNestedPath 时允许提取
    expect(parseTemplateVariables('Hi ${user.name}', { allowNestedPath: true })).toEqual([
      'user.name',
    ]);
  });

  it('validateTemplateVariables 精确诊断未声明变量、未使用变量与非法嵌套路径', () => {
    const result = validateTemplateVariables(
      '尊敬的 ${name}，您的订单 ${orderNo} 金额 ${amount}，附注 ${user.secret}',
      ['name', 'orderNo', 'unusedKey', ''],
    );

    expect(result.valid).toBe(false);
    expect(result.referenced).toEqual(['name', 'orderNo', 'amount']);
    expect(result.undeclared).toEqual(['amount']);
    expect(result.unused).toEqual(['unusedKey']);
    expect(result.nestedPaths).toEqual(['user.secret']);

    const cleanResult = validateTemplateVariables('验证码 ${code}', ['code']);
    expect(cleanResult.valid).toBe(true);
    expect(cleanResult.undeclared).toEqual([]);
    expect(cleanResult.unused).toEqual([]);
    expect(cleanResult.nestedPaths).toEqual([]);
  });

  it('insertVariableAtCursor 精确计算选区替换、边界钳位与新光标下标', () => {
    // 1. 中间光标插入
    const insertedMid = insertVariableAtCursor('您好，验证码有效', 2, 2, 'code');
    expect(insertedMid).toEqual({
      content: '您好${code}，验证码有效',
      cursor: 9,
      selectionStart: 9,
      selectionEnd: 9,
      token: '${code}',
    });

    // 2. 替换选中文本区间
    const replaced = insertVariableAtCursor('您好 [姓名]，请查收', 3, 7, 'userName');
    expect(replaced.content).toBe('您好 ${userName}，请查收');
    expect(replaced.cursor).toBe(14);

    // 3. 光标越界或未传入时安全钳位至末尾
    const appended = insertVariableAtCursor('验证码：', null, undefined, 'code');
    expect(appended.content).toBe('验证码：${code}');
    expect(appended.cursor).toBe(11);

    // 4. 自定义语法插入与非法空变量名拦截
    expect(insertVariableAtCursor('Hi ', 3, 3, 'user', 'double-brace').content).toBe('Hi {{user}}');
    expect(() => formatTemplatePlaceholder('   ')).toThrow(BusinessException);
  });
});
