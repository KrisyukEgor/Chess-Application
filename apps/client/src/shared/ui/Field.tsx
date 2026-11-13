import { forwardRef, InputHTMLAttributes } from 'react';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(
  ({ label, error, id, ...input }, ref) => (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <input
        ref={ref}
        id={id}
        className={`field__input${error ? ' field__input--invalid' : ''}`}
        {...input}
      />
      {error && <span className="field__error">{error}</span>}
    </label>
  ),
);

Field.displayName = 'Field';
