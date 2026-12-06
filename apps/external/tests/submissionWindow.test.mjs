import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/shared/domain/submissionWindow.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('submission windows: DateOnly formatting preserves the calendar date', () => {
  assert.equal(api.formatSubmissionRange('2026-12-05', '2026-12-10'), '05/12/2026 a 10/12/2026');
  assert.equal(api.formatSubmissionRange('2026-12-20', '2026-12-25'), '20/12/2026 a 25/12/2026');
  assert.equal(api.formatSubmissionRange('2027-01-05', '2027-01-10'), '05/01/2027 a 10/01/2027');
  assert.equal(api.formatSubmissionRange(null, '2027-01-10'), null);
  assert.equal(api.formatSubmissionRange('2027-02-30', '2027-03-10'), null);
  assert.equal(api.formatSubmissionRange('2027-01-10', '2027-01-05'), null);
});
test('submission windows: uses backend status, not browser date', () => {
  assert.equal(api.getSubmissionWindowState(1).label, 'Janela ainda não iniciada');
  assert.equal(api.getSubmissionWindowState(2).label, 'Janela aberta');
  assert.equal(api.getSubmissionWindowState(3).label, 'Janela encerrada');
  assert.equal(api.getSubmissionWindowState().label, 'Situação não informada');
});
test('submission windows: no fabricated result for unknown or non-applicable delay', () => {
  assert.equal(api.getSubmissionResult(true), 'Enviado com atraso');
  assert.equal(api.getSubmissionResult(false), 'Enviado sem atraso');
  assert.equal(api.getSubmissionResult(null), null);
  assert.equal(api.getSubmissionResult(), null);
});
