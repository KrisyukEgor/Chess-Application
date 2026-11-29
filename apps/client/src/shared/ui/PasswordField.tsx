import type { InputHTMLAttributes } from 'react';
import { forwardRef, useId, useState } from 'react';

import { ru } from '@/shared/i18n';

interface PasswordFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, error, id, ...input }, ref) => {
    const [visible, setVisible] = useState(false);
    const errorId = useId();
    const action = visible ? ru.common.hidePassword : ru.common.showPassword;

    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {label}
        </label>
        <span className="field__password">
          <input
            ref={ref}
            id={id}
            className={`field__input${error ? ' field__input--invalid' : ''}`}
            {...input}
            type={visible ? 'text' : 'password'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <button
            className="field__toggle"
            type="button"
            aria-pressed={visible}
            aria-label={`${action}: ${label}`}
            onClick={() => setVisible((value) => !value)}
          >
            {action}
          </button>
        </span>
        {error && (
          <span id={errorId} className="field__error" role="alert">
            {error}
          </span>
        )}
      </div>
    );
  },
);

PasswordField.displayName = 'PasswordField';
