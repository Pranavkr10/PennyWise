import { describe, expect, it } from 'vitest';
import { META } from '../test/fixtures';
import { validateAmount, validatePassword, validateEmail, dateBounds, compactErrors } from './validation';

const { rules } = META;

describe('validation helpers (driven by the API contract)', () => {
  it('checks amounts against min, max and decimals', () => {
    expect(validateAmount('1250', rules)).toBeNull();
    expect(validateAmount('99.50', rules)).toBeNull();
    expect(validateAmount('', rules)).toMatch(/Enter an amount/);
    expect(validateAmount('abc', rules)).toMatch(/Enter a number/);
    expect(validateAmount('-5', rules)).toMatch(/Enter a number/);
    expect(validateAmount('0', rules)).toMatch(/greater than 0/);
    expect(validateAmount('1.234', rules)).toMatch(/2 decimal places/);
    expect(validateAmount('1000000001', rules)).toMatch(/can't exceed/);
  });

  it('follows the password policy it is given', () => {
    expect(validatePassword('Demo1234', rules)).toBeNull();
    expect(validatePassword('short1', rules)).toMatch(/at least 8/);
    expect(validatePassword('allletters', rules)).toMatch(/letter and one number/);
    expect(validatePassword('Abc12345', { ...rules, password: { ...rules.password, minLength: 12 } })).toMatch(
      /at least 12/,
    );
  });

  it('validates emails, date bounds and compacts errors', () => {
    expect(validateEmail(' a@b.co ')).toBeNull();
    expect(validateEmail('nope')).not.toBeNull();
    expect(dateBounds(rules)).toEqual({ min: '2000-01-01', max: '2100-12-31' });
    expect(compactErrors({ a: null, b: 'x', c: undefined })).toEqual({ b: 'x' });
  });
});
