import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { askChat } from '../../api/client';
import { useChat } from '../../context/contexts';
import Drawer from '../ui/Drawer';
import Icon from '../ui/Icon';
import './Chatbot.css';

// Product pages have their own link to the assistant. Checkout and shop management stay clear.
const WITHOUT_LAUNCHER = /^\/(product|checkout|manage|add-product|update-product)(\/|$)/;

export default function Chatbot() {
  const { isOpen, draft, open, close } = useChat();
  const { pathname } = useLocation();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, loading]);

  const send = async (text) => {
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const reply = await askChat(text);
      if (!reply.trim()) throw new Error('Empty answer');
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'The assistant is not answering right now. Please try again in a moment.', error: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!WITHOUT_LAUNCHER.test(pathname) && (
        <button type="button" className="chatbot-launcher" onClick={() => open()} aria-label="Ask the assistant">
          <Icon name="chat" />
          <span aria-hidden="true">Ask</span>
        </button>
      )}
      <Drawer isOpen={isOpen} onClose={close} title="Ask the assistant" className="chatbot">
        <div className="chatbot-messages" aria-live="polite">
          {messages.length === 0 && (
            <p className="muted">
              Ask about a product, compare two, or describe what you need. Answers are written by AI, so check the
              product page before you buy.
            </p>
          )}
          {messages.map((message, i) => (
            <p key={i} className={`chatbot-message is-${message.role} ${message.error ? 'is-error' : ''}`}>
              <span className="visually-hidden">{message.role === 'user' ? 'You: ' : 'Assistant: '}</span>
              {message.text}
            </p>
          ))}
          {loading && <p className="chatbot-message is-assistant chatbot-typing">Thinking…</p>}
          <div ref={endRef} />
        </div>
        <ChatForm key={draft} draft={draft} disabled={loading} onSend={send} />
      </Drawer>
    </>
  );
}

function ChatForm({ draft, disabled, onSend }) {
  const [text, setText] = useState(draft);
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText('');
  };
  return (
    <form className="chatbot-form" onSubmit={submit}>
      <label htmlFor="chat-input" className="visually-hidden">
        Your question
      </label>
      <input
        id="chat-input"
        className="input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type your question"
        autoComplete="off"
        data-autofocus
      />
      <button type="submit" className="btn btn-primary" disabled={disabled || !text.trim()} aria-label="Send">
        <Icon name="arrow" />
      </button>
    </form>
  );
}
