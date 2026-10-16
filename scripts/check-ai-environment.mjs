import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { checkToolchain } from './check-toolchain.mjs';

export function checkAiEnvironment(raw, nodeVersion = process.versions.node) {
  const issues = [];
  const [major, minor] = nodeVersion.split('.').map(Number);
  if (major !== 24 || minor < 12) issues.push('Use Node >=24.12.0 e <25.');
  for (const key of ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID']) {
    if (!raw[`VITE_FIREBASE_${key}`]?.trim())
      issues.push(`Preencha VITE_FIREBASE_${key} em .env.local.`);
  }
  if (raw.VITE_FIREBASE_PROJECT_ID && raw.VITE_FIREBASE_PROJECT_ID !== 'timekeeper-d9a0a')
    issues.push('O projeto esperado para este ambiente é timekeeper-d9a0a.');
  if (!raw.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim())
    issues.push(
      'Preencha VITE_FIREBASE_APPCHECK_SITE_KEY com a chave pública reCAPTCHA Enterprise do App Check.',
    );
  if (raw.VITE_FIREBASE_APPCHECK_DEBUG !== 'true')
    issues.push('Defina VITE_FIREBASE_APPCHECK_DEBUG=true somente em .env.ai-local.local.');
  return issues;
}

async function main() {
  const issues = checkAiEnvironment(loadEnv('ai-local', process.cwd(), 'VITE_'));
  try {
    checkToolchain();
  } catch {
    issues.push('Execute com npm 10.6.0, conforme packageManager.');
  }
  try {
    const sdk = await import('firebase/functions');
    if (![sdk.getFunctions, sdk.httpsCallable].every((value) => typeof value === 'function'))
      issues.push('Firebase SDK sem as exportações esperadas de Functions.');
    await import('../functions/src/index.mjs');
  } catch {
    issues.push('Instale as dependências com npm ci.');
  }
  console.log('AI Chess · diagnóstico local (sem chamadas de IA ou alterações remotas)');
  console.log('Provider: Gemini Developer API · database: ai-chess');
  if (issues.length) {
    for (const issue of issues) console.log(`PENDENTE: ${issue}`);
    console.log('Passo a passo: docs/ai-local.md');
    process.exitCode = 1;
    return;
  }
  console.log('Configuração local preenchida; inicie npm run dev:ai e abra /firebase.');
  console.log(
    'Ainda validar: publicação de aiChessProbe/aiChessGame, secret, App Check, login e aprovação de membros.',
  );
  console.log('Este diagnóstico não comprova acesso remoto nem geração de respostas.');
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main();
