import type {
  FC,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

interface Base {
  label: string;
  hint?: string;
  error?: string;
  full?: boolean;
}

function containerClass(full?: boolean) {
  return full ? 'jf-field-full' : '';
}

export const TextField: FC<Base & InputHTMLAttributes<HTMLInputElement>> = ({
  label,
  hint,
  error,
  full,
  className = '',
  ...rest
}) => (
  <label className={`block ${containerClass(full)}`}>
    <span className="jf-label">{label}</span>
    <input
      {...rest}
      className={`jf-input ${error ? 'border-danger' : ''} ${className}`}
    />
    {hint && !error && <span className="jf-hint">{hint}</span>}
    {error && <span className="jf-error">{error}</span>}
  </label>
);

export const TextAreaField: FC<
  Base & TextareaHTMLAttributes<HTMLTextAreaElement>
> = ({ label, hint, error, full, className = '', ...rest }) => (
  <label className={`block ${containerClass(full)}`}>
    <span className="jf-label">{label}</span>
    <textarea
      {...rest}
      className={`jf-input ${error ? 'border-danger' : ''} ${className}`}
    />
    {hint && !error && <span className="jf-hint">{hint}</span>}
    {error && <span className="jf-error">{error}</span>}
  </label>
);

interface SelectProps extends Base, SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: string; label: string }[];
}

export const SelectField: FC<SelectProps> = ({
  label,
  hint,
  error,
  full,
  options,
  className = '',
  ...rest
}) => (
  <label className={`block ${containerClass(full)}`}>
    <span className="jf-label">{label}</span>
    <select
      {...rest}
      className={`jf-input ${error ? 'border-danger' : ''} ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    {hint && !error && <span className="jf-hint">{hint}</span>}
    {error && <span className="jf-error">{error}</span>}
  </label>
);

export const CheckboxField: FC<
  { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>
> = ({ label, hint, ...rest }) => (
  <label className="jf-check">
    <input type="checkbox" {...rest} />
    <span>
      {label}
      {hint && <span className="jf-hint block">{hint}</span>}
    </span>
  </label>
);
