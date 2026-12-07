'use client';

import { useEffect, useState } from 'react';
import styles from './operation-notice.module.css';

// Keep the live region mounted; notifications never move focus or cover the editor.
export function OperationNotice({ message, revision = 0 }: { message: string; revision?: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(Boolean(message));
    if (!message) return;
    const timer = window.setTimeout(() => setVisible(false), 4500);
    return () => window.clearTimeout(timer);
  }, [message, revision]);
  return <div className={styles.notice} role="status" aria-live="polite" aria-atomic="true" hidden={!visible || !message}>
    <span aria-hidden="true">✓</span><span>{message}</span>
    <button type="button" aria-label="操作結果の通知を閉じる" onClick={() => setVisible(false)}>×</button>
  </div>;
}
