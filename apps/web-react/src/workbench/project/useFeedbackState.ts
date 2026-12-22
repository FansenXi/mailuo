import {useCallback, useEffect, useState} from 'react';
import type {Session} from './useSessionState';

export function useFeedbackState({session}: {session: Session}) {
  const {cacheKeyRef, workspaceCacheKey} = session;
  const [message, publishMessage] = useState<{workspace: string; text: string; transient: boolean}>();
  const setNotice = useCallback((text: string, kind: 'confirmation' | 'persistent' = 'persistent') => {
    publishMessage(text ? {workspace: cacheKeyRef.current, text, transient: kind === 'confirmation'} : undefined);
  }, []);
  const notice = message?.workspace === workspaceCacheKey ? message.text : '';
  useEffect(() => {
    // Keep instructions and failures readable. Only short confirmations expire on their own.
    if (!message?.transient || message.workspace !== workspaceCacheKey) return;
    const dismiss = () => publishMessage((current) => (current === message ? undefined : current));
    const timeout = window.setTimeout(dismiss, 4000);
    window.addEventListener('pointerdown', dismiss, true);
    window.addEventListener('keydown', dismiss, true);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('pointerdown', dismiss, true);
      window.removeEventListener('keydown', dismiss, true);
    };
  }, [message, workspaceCacheKey]);

  return {setNotice, notice};
}
