import assert from 'node:assert/strict';
import test from 'node:test';
import { checkAiEnvironment } from './check-ai-environment.mjs';
const complete = {
  VITE_FIREBASE_API_KEY: 'public-test-value',
  VITE_FIREBASE_AUTH_DOMAIN: 'timekeeper-d9a0a.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'timekeeper-d9a0a',
  VITE_FIREBASE_APP_ID: 'web',
  VITE_FIREBASE_APPCHECK_SITE_KEY: 'public-recaptcha-key',
  VITE_FIREBASE_APPCHECK_DEBUG: 'true',
};
test('aceita configuração local completa sem consultar serviços', () => {
  assert.deepEqual(checkAiEnvironment(complete, '24.12.0'), []);
});
test('mostra campos pendentes sem imprimir seus valores', () => {
  const issues = checkAiEnvironment({ VITE_FIREBASE_API_KEY: 'public-test-value' }, '24.18.0').join(
    '\n',
  );
  assert.match(issues, /APP_ID/);
  assert.match(issues, /APPCHECK_SITE_KEY/);
  assert.match(issues, /APPCHECK_DEBUG/);
  assert.doesNotMatch(issues, /public-test-value/);
});
test('rejeita outro projeto e versão de Node incompatível', () => {
  assert.match(
    checkAiEnvironment({ ...complete, VITE_FIREBASE_PROJECT_ID: 'other' }, '25.0.0').join('\n'),
    /timekeeper-d9a0a/,
  );
  assert.match(checkAiEnvironment(complete, '24.11.0').join('\n'), /Node/);
  assert.match(checkAiEnvironment(complete, '22.20.0').join('\n'), /Node/);
});
