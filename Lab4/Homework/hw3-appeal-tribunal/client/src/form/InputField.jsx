import { useId } from 'react';
import { useFormContext } from './FormContext.js';

/**
 * One labelled control wired to FormContext: input (text/email/url/number/checkbox), textarea or select.
 * The error is linked with aria-invalid + aria-describedby and announced with role="alert".
 *
 * @param {{ label: string, name: string, as?: 'input' | 'textarea' | 'select', type?: string, hint?: string,
 *   options?: Array<{ value: string, label: string }> } & Record<string, unknown>} props
 */
export default function InputField({ label, name, as = 'input', type = 'text', hint, options = [], ...rest }) {
  const { values, errors, handleChange, handleBlur } = useFormContext();
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const error = errors[name];
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  const shared = {
    ...rest,
    id,
    name,
    onChange: handleChange,
    onBlur: handleBlur,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
  };

  const isCheckbox = as === 'input' && type === 'checkbox';
  let control;
  if (as === 'textarea') {
    control = <textarea {...shared} value={values[name]} />;
  } else if (as === 'select') {
    control = (
      <select {...shared} value={values[name]}>
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (isCheckbox) {
    control = <input {...shared} type="checkbox" checked={values[name] === true} />;
  } else {
    control = <input {...shared} type={type} value={values[name]} />;
  }

  return (
    <p className={isCheckbox ? 'field field-checkbox' : 'field'}>
      {isCheckbox && control}
      <label htmlFor={id}>{label}</label>
      {!isCheckbox && control}
      {hint && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} role="alert" className="field-error">
          {error}
        </span>
      )}
    </p>
  );
}
