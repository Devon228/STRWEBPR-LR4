import { useEffect, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { aiApi } from '../api/pharmacyApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from './Badge.jsx';

const initialState = {
  messages: [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Здравствуйте! Я ИИ-консультант аптеки «Здоровье+». Задайте вопрос о препаратах, хранении или приёме лекарств.',
      provider: 'system',
    },
  ],
  pending: false,
};

function chatReducer(state, action) {
  switch (action.type) {
    case 'SUBMIT':
      return { ...state, pending: true, messages: [...state.messages, action.message] };
    case 'ANSWER':
      return { ...state, pending: false, messages: [...state.messages, action.message] };
    case 'ERROR':
      return { ...state, pending: false, messages: [...state.messages, action.message] };
    default:
      return state;
  }
}

// Функциональный компонент с хуком useReducer и textarea для вопроса.
export function AiConsultant() {
  const { user } = useAuth();
  const [chat, dispatch] = useReducer(chatReducer, initialState);
  const [question, setQuestion] = useState('');
  const [formError, setFormError] = useState('');
  const messagesEndRef = useRef(null);
  const counterRef = useRef(0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chat.messages, chat.pending]);

  const handleQuestionChange = (event) => {
    setQuestion(event.target.value);
    if (formError) setFormError('');
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      onCustomerConsult(event);
    }
  };

  const onCustomerConsult = async (event) => {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 3) {
      setFormError('Введите вопрос не короче 3 символов.');
      return;
    }
    if (!user) {
      setFormError('Войдите, чтобы задать вопрос.');
      return;
    }
    counterRef.current += 1;
    const userId = `user-${counterRef.current}`;
    const answerId = `assistant-${counterRef.current}`;
    dispatch({ type: 'SUBMIT', message: { id: userId, role: 'user', text } });
    setQuestion('');
    try {
      const data = await aiApi.consult(text);
      dispatch({
        type: 'ANSWER',
        message: {
          id: answerId,
          role: 'assistant',
          text: data.answer,
          provider: data.provider,
          model: data.model,
          degraded: data.degraded,
          cached: data.cached,
          prompt: data.prompt,
        },
      });
    } catch (error) {
      dispatch({
        type: 'ERROR',
        message: {
          id: answerId,
          role: 'assistant',
          text: error.message || 'Не удалось получить ответ AI.',
          provider: 'error',
        },
      });
    }
  };

  return (
    <section className="ai-card ai-card--chat" aria-labelledby="ai-consultant-title">
      <header className="ai-card__header">
        <div>
          <h2 id="ai-consultant-title">ИИ-консультант</h2>
          <p className="muted">Задайте вопрос о препаратах и их приёме.</p>
        </div>
        <Badge color="blue">AI API</Badge>
      </header>

      <div className="chat-window" aria-live="polite">
        {chat.messages.map((message) => (
          <div key={message.id} className={`chat-message chat-message--${message.role}`}>
            <div className="chat-message__bubble">
              <p>{message.text}</p>
              {message.provider && message.provider !== 'system' && (
                <div className="chat-message__meta">
                  <Badge color={message.degraded ? 'amber' : message.provider === 'error' ? 'red' : 'green'}>
                    {message.degraded
                      ? 'локальные правила'
                      : message.provider === 'error'
                        ? 'ошибка'
                        : `провайдер: ${message.provider}`}
                  </Badge>
                  {message.cached && <Badge color="blue">из кэша</Badge>}
                  {message.model && <span className="chat-model">модель: {message.model}</span>}
                </div>
              )}
              {message.prompt && (
                <details className="prompt-details">
                  <summary>Промпт, отправленный в AI</summary>
                  <pre>{message.prompt}</pre>
                </details>
              )}
            </div>
          </div>
        ))}
        {chat.pending && (
          <div className="chat-message chat-message--assistant">
            <div className="chat-message__bubble chat-message__bubble--typing">ИИ думает...</div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form className="ai-form chat-form" onSubmit={onCustomerConsult} noValidate>
        <label className="form-field">
          <span>Ваш вопрос</span>
          <textarea
            name="question"
            rows={3}
            value={question}
            onChange={handleQuestionChange}
            onKeyDown={handleKeyDown}
            placeholder="Например: можно ли принимать ибупрофен вместе с эналаприлом?"
            maxLength={1000}
          />
        </label>
        {formError && <div className="form-alert form-alert--error">{formError}</div>}
        {!user && (
          <div className="form-alert form-alert--warning">
            Войдите, чтобы задать вопрос. <Link to="/login">Войти</Link>
          </div>
        )}
        <div className="form-actions form-actions--between">
          <small className="muted">Ctrl+Enter — быстрая отправка</small>
          <button type="submit" className="btn btn-primary" disabled={chat.pending || !user}>
            {chat.pending ? 'Отправка...' : 'Отправить'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default AiConsultant;
