/// <reference types="vitest/globals" />

import '@testing-library/jest-dom';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Desmonta a arvore, limpa o DOM e o localStorage apos cada teste.
afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom não implementa os métodos de diálogo nativo. Os testes Chromium cobrem
// foco, modalidade e fechamento por Esc com a implementação do navegador.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
};

// A top layer real é verificada no Chromium; jsdom mantém a visibilidade observável.
HTMLElement.prototype.showPopover = function () {
  this.style.display = 'block';
};
HTMLElement.prototype.hidePopover = function () {
  this.style.display = 'none';
};

// jsdom não captura ponteiros. O gesto real é exercitado no Chromium.
const capturedPointers = new WeakMap<HTMLElement, Set<number>>();
HTMLElement.prototype.setPointerCapture = function (id) {
  const pointers = capturedPointers.get(this) ?? new Set<number>();
  pointers.add(id);
  capturedPointers.set(this, pointers);
};
HTMLElement.prototype.hasPointerCapture = function (id) {
  return capturedPointers.get(this)?.has(id) ?? false;
};
HTMLElement.prototype.releasePointerCapture = function (id) {
  capturedPointers.get(this)?.delete(id);
};
