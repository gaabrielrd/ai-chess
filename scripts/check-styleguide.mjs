#!/usr/bin/env node
// Verifica tokens locais, componentes compartilhados e ausência do kit anterior.
// --strict transforma avisos em falha; faz parte do validate.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = resolve(scriptDir, '..');

export const TOKENS_FILE = 'src/styles/tokens.css';
export const ICON_LIBRARY = 'lucide-react';
export const REQUIRED_THEME_TOKENS = [
  '--paper',
  '--paper-2',
  '--ink',
  '--ink-soft',
  '--accent',
  '--on-accent',
  '--line',
  '--danger',
  '--danger-bg',
  '--board-light',
  '--board-dark',
  '--glass',
];
export const REQUIRED_SCALE_TOKENS = [
  '--font-sans',
  '--font-mono',
  '--text-md',
  '--space-4',
  '--radius-md',
  '--transition-base',
  '--icon-size',
];
export const REQUIRED_COMPONENTS = [
  'Alert',
  'Button',
  'Card',
  'Dialog',
  'EmptyState',
  'ErrorState',
  'Input',
  'LoadingState',
  'PageHeader',
  'Select',
];

/** Bibliotecas de ícones que competem com a padrão. */
const FORBIDDEN_ICON_PACKAGES = [
  'react-icons',
  '@heroicons/react',
  '@mui/icons-material',
  '@fortawesome/react-fontawesome',
  '@phosphor-icons/react',
  'phosphor-react',
  'react-feather',
  'feather-icons',
  '@tabler/icons-react',
  'bootstrap-icons',
];

// Cores literais em CSS. Nomes de cor cobrem só os mais comuns: a intenção é
// pegar o descuido, não policiar o dicionário inteiro do CSS.
const COLOR_PATTERNS = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\brgba?\(/,
  /\bhsla?\(/,
  /\b(?:oklch|oklab|lab|lch|color)\(/,
  /:\s*(?:white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|navy|teal|olive|maroon|lime|aqua|fuchsia)\b/,
];

function listFiles(directory, extensions) {
  if (!existsSync(directory)) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(path, extensions));
    if (entry.isFile() && extensions.has(extname(entry.name))) files.push(path);
  }
  return files;
}

function normalized(path) {
  return path.split(sep).join('/');
}

/** Remove comentários para não acusar cor citada em explicação. */
function withoutComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function checkTokens(root, warnings) {
  const tokensPath = join(root, TOKENS_FILE);
  if (!existsSync(tokensPath)) {
    warnings.push(`${TOKENS_FILE}: tokens locais ausentes; restaure a base visual.`);
  } else {
    const tokens = withoutComments(readFileSync(tokensPath, 'utf8'));
    for (const token of [...REQUIRED_THEME_TOKENS, ...REQUIRED_SCALE_TOKENS]) {
      if (!new RegExp(`(?:^|[^-\\w])${token}\\s*:`, 'm').test(tokens)) {
        warnings.push(`${TOKENS_FILE}: token obrigatório "${token}" não está declarado.`);
      }
    }
  }

  const mainPath = join(root, 'src/main.tsx');
  if (!existsSync(mainPath) || !readFileSync(mainPath, 'utf8').includes('./styles/global.css')) {
    warnings.push('src/main.tsx: importe "./styles/global.css" uma única vez.');
  }

  const indexPath = join(root, 'index.html');
  if (
    existsSync(indexPath) &&
    !/<html[^>]*\sdata-theme=["']dark["']/.test(readFileSync(indexPath, 'utf8'))
  ) {
    warnings.push('index.html: declare o tema no <html> (ex.: data-theme="dark").');
  }
}

// Themes remain strict: every offered variant must declare its full color contract.
function checkCustomizationPalettes(root, warnings) {
  const catalogPath = join(root, 'src/features/customization/model/preferences.ts');
  const tokensPath = join(root, TOKENS_FILE);
  if (!existsSync(catalogPath) || !existsSync(tokensPath)) return;
  const catalog = readFileSync(catalogPath, 'utf8');
  const tokens = withoutComments(readFileSync(tokensPath, 'utf8'));
  const contracts = [
    [
      'SITE_THEMES',
      'theme',
      [
        '--paper',
        '--paper-2',
        '--surface-raised',
        '--ambient',
        '--glass',
        '--line',
        '--ink',
        '--ink-soft',
        '--accent',
        '--accent-hover',
        '--accent-dim',
        '--on-accent',
        '--danger',
        '--danger-line',
        '--danger-bg',
        '--danger-bg-hover',
        '--success',
        '--field-bg',
        '--field-border',
        '--shadow',
        '--backdrop',
      ],
    ],
    [
      'BOARD_THEMES',
      'board',
      ['--board-light', '--board-dark', '--board-last', '--board-selected', '--board-label'],
    ],
  ];
  for (const [name, attribute, required] of contracts) {
    const section = catalog.match(new RegExp(`${name} = \\[([\\s\\S]*?)\\]`))?.[1] ?? '';
    const ids = [...section.matchAll(/id:\s*['"]([a-z-]+)['"]/g)].map((match) => match[1]);
    for (const id of ids) {
      const block =
        tokens.match(new RegExp(`\\[data-${attribute}=['"]${id}['"]\\]\\s*\\{([^}]+)\\}`))?.[1] ??
        '';
      for (const token of required) {
        if (!block.includes(`${token}:`))
          warnings.push(`${TOKENS_FILE}: paleta ${id} deve declarar ${token}.`);
      }
    }
  }
}

function checkCssLiterals(root, warnings) {
  const sourceRoot = join(root, 'src');
  for (const file of listFiles(sourceRoot, new Set(['.css']))) {
    const label = normalized(relative(root, file));
    if (label === TOKENS_FILE) continue;
    const lines = withoutComments(readFileSync(file, 'utf8')).split('\n');
    lines.forEach((line, index) => {
      if (COLOR_PATTERNS.some((pattern) => pattern.test(line))) {
        warnings.push(
          `${label}:${index + 1}: cor literal fora de tokens.css; use var(--token). -> ${line.trim()}`,
        );
      }
    });
  }
}

function checkIcons(root, warnings) {
  const packagePath = join(root, 'package.json');
  if (existsSync(packagePath)) {
    const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
    const dependencies = pkg.dependencies ?? {};
    if (dependencies['@vitru/styleguide'])
      warnings.push('package.json: remova o kit antigo "@vitru/styleguide".');
    if (!dependencies[ICON_LIBRARY]) {
      warnings.push(`package.json: "${ICON_LIBRARY}" deve estar em dependencies.`);
    }
    for (const forbidden of FORBIDDEN_ICON_PACKAGES) {
      if (dependencies[forbidden] || (pkg.devDependencies ?? {})[forbidden]) {
        warnings.push(
          `package.json: "${forbidden}" concorre com a biblioteca padrão "${ICON_LIBRARY}".`,
        );
      }
    }
  }

  const sourceRoot = join(root, 'src');
  for (const file of listFiles(sourceRoot, new Set(['.ts', '.tsx']))) {
    const label = normalized(relative(root, file));
    const content = readFileSync(file, 'utf8');
    if (/from\s+['"]@vitru\/styleguide/.test(content))
      warnings.push(`${label}: remova o import do kit antigo.`);
    for (const forbidden of FORBIDDEN_ICON_PACKAGES) {
      if (new RegExp(`from\\s+['"]${forbidden.replace(/[/@]/g, '\\$&')}`).test(content)) {
        warnings.push(`${label}: importe ícones de "${ICON_LIBRARY}", não de "${forbidden}".`);
      }
    }
  }
}

function checkKit(root, warnings) {
  const indexPath = join(root, 'src/shared/ui/index.tsx');
  if (!existsSync(indexPath)) {
    warnings.push(`${indexPath}: declarações públicas do kit ausentes.`);
    return;
  }
  const index = readFileSync(indexPath, 'utf8');
  for (const component of REQUIRED_COMPONENTS) {
    if (!new RegExp(`\\b${component}\\b`).test(index)) {
      warnings.push(`shared/ui: o kit base perdeu "${component}" (docs/styleguide.md).`);
    }
  }
}

export function checkStyleguide(root = defaultRoot) {
  const warnings = [];
  checkTokens(root, warnings);
  checkCustomizationPalettes(root, warnings);
  checkCssLiterals(root, warnings);
  checkIcons(root, warnings);
  checkKit(root, warnings);
  return warnings;
}

function main() {
  const rootFlag = process.argv.indexOf('--root');
  const root = rootFlag >= 0 ? resolve(process.argv[rootFlag + 1]) : defaultRoot;
  const strict = process.argv.includes('--strict');
  const warnings = checkStyleguide(root);

  if (warnings.length === 0) {
    console.log('Verificação do styleguide OK.');
    return;
  }

  const title = strict ? 'Verificação do styleguide FALHOU' : 'Avisos do styleguide';
  console[strict ? 'error' : 'warn'](`${title}:\n`);
  for (const warning of warnings) console[strict ? 'error' : 'warn'](`  - ${warning}`);
  if (strict) {
    process.exitCode = 1;
    return;
  }
  console.warn(
    `\n${warnings.length} aviso(s). Regras em docs/styleguide.md. Use --strict para falhar.`,
  );
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main();
