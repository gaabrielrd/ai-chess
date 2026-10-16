import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectId = 'timekeeper-d9a0a';
const databaseId = 'ai-chess';
const usage = 'Uso: npm run seed -- --approve-email pessoa@exemplo.com';

export function parseSeedArgs(args) {
  if (args.length === 1 && args[0] === '--help') return null;
  if (args.length !== 2 || args[0] !== '--approve-email') throw new Error(usage);
  const email = args[1].trim().toLowerCase();
  const [local, domain, extra] = email.split('@');
  const validLocal = /^[a-z0-9!#$%&'*+\-/=?^_`{|}~.]+$/;
  const validDomain = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
  if (
    email.length > 254 ||
    !local ||
    local.length > 64 ||
    !domain ||
    extra !== undefined ||
    !validLocal.test(local) ||
    local.includes('/') ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !validDomain.test(domain) ||
    domain.split('.').some((label) => label.length > 63)
  )
    throw new Error('E-mail inválido. Informe um endereço como pessoa@exemplo.com.');
  return email;
}

export async function openMemberStore(env) {
  const emulator = env.FIRESTORE_EMULATOR_HOST;
  if (emulator && emulator !== '127.0.0.1:8085') {
    throw new Error('Emulador não permitido.');
  }
  const { applicationDefault, initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const targetProject = emulator ? 'demo-ai-chess' : projectId;
  const app = initializeApp(
    {
      projectId: targetProject,
      ...(emulator ? {} : { credential: applicationDefault() }),
    },
    'ai-chess-seed',
  );
  let db;
  try {
    db = getFirestore(app, databaseId);
  } catch (error) {
    await deleteApp(app);
    throw error;
  }
  return {
    target: `${emulator ? 'EMULADOR · ' : ''}${targetProject} / ${databaseId}`,
    approve: (email) =>
      db.collection('members').doc(email).set({ approved: true }, { merge: true }),
    publishModels: (record) =>
      db.collection('settings').doc('ai-models').set(record, { merge: true }),
    readModels: async () => (await db.collection('settings').doc('ai-models').get()).data(),
    async close() {
      try {
        await db.terminate();
      } finally {
        await deleteApp(app);
      }
    },
  };
}

export async function seed(
  args,
  { env = process.env, connect = openMemberStore, log = console.log, error = console.error } = {},
) {
  let email;
  try {
    email = parseSeedArgs(args);
  } catch (cause) {
    error(cause.message);
    return 1;
  }
  if (email === null) {
    log(usage);
    log('Aprova um membro na database ai-chess usando credenciais administrativas locais (ADC).');
    return 0;
  }
  if (env.FIRESTORE_EMULATOR_HOST && env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8085') {
    error('FIRESTORE_EMULATOR_HOST deve ser 127.0.0.1:8085 para testes locais.');
    return 1;
  }
  try {
    const store = await connect(env);
    try {
      await store.approve(email);
    } finally {
      await store.close();
    }
    log(`Aprovado: ${email} · ${store.target}`);
    return 0;
  } catch {
    error(
      'Não foi possível aprovar o membro. Confira as credenciais ADC, a permissão de escrita e a conexão.',
    );
    error('Autenticação local: gcloud auth application-default login');
    error('Detalhes de configuração: docs/ai-local.md');
    return 1;
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  process.exitCode = await seed(process.argv.slice(2));
}
