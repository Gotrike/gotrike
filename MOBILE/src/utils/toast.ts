export type ToastType = 'info' | 'success' | 'error';

export interface ToastPayload {
  title: string;
  message?: string;
  type?: ToastType;
}

let handler: ((toast: ToastPayload) => void) | null = null;

export function registerToastHandler(fn: (toast: ToastPayload) => void) {
  handler = fn;
}

export function unregisterToastHandler() {
  handler = null;
}

export function showToast(toast: ToastPayload) {
  handler?.(toast);
}
