import { useCallback, useMemo, useState } from 'react';
import { ChatContext } from './contexts';

export function ChatProvider({ children }) {
  const [state, setState] = useState({ isOpen: false, draft: '' });
  /** Opens the assistant, with a question already typed if one is given. */
  const open = useCallback((draft = '') => setState({ isOpen: true, draft }), []);
  const close = useCallback(() => setState({ isOpen: false, draft: '' }), []);
  const value = useMemo(() => ({ ...state, open, close }), [state, open, close]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
