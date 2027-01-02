import test from 'node:test';
import assert from 'node:assert/strict';
import { copyrightYear, stampCopyright, copyrightYears } from './stamp-copyright-year.mjs';

test('copyright year follows America/New_York', () => {
  assert.equal(copyrightYear(new Date('2027-01-01T04:30:00Z')), '2026');
  assert.equal(copyrightYear(new Date('2027-01-01T05:30:00Z')), '2027');
});

test('stamp replaces only the ShoreList copyright year', () => {
  const src = '<p>&copy; 2027 ShoreList LLC</p><p>Christmas events 2026</p><footer>© 2027 ShoreList</footer>';
  const next = stampCopyright(src, '2027');
  assert.equal(next, '<p>&copy; 2027 ShoreList LLC</p><p>Christmas events 2026</p><footer>© 2027 ShoreList</footer>');
  assert.deepEqual(copyrightYears(next), ['2027', '2027']);
});
