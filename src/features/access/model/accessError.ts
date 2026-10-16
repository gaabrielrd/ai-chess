export function accessError(error: unknown) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request')
    return 'Login cancelado. Você pode tentar novamente.';
  if (code === 'auth/popup-blocked')
    return 'O navegador bloqueou a janela do Google. Permita a janela e tente novamente.';
  if (code === 'permission-denied')
    return 'O Firebase negou o acesso. Verifique a aprovação do membro e as regras da database ai-chess.';
  return 'Não foi possível acessar o Firebase. Verifique a conexão e a configuração do projeto e tente novamente.';
}
