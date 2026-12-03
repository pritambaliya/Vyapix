import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const Input = forwardRef(
  (
    {
      label,
      name,
      type = 'text',
      placeholder,
      value,
      onChange,
      error,
      helperText,
      required = false,
      disabled = false,
      icon: Icon,
      prefix,
      suffix,
      className = '',
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === 'password';
    const inputType = isPassword
      ? showPassword
        ? 'text'
        : 'password'
      : type;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={name}
            className="block text-xs font-medium text-slate-700 dark:text-[#d4d4d4]"
          >
            {label}
            {required && (
              <span className="ml-1 text-rose-500">*</span>
            )}
          </label>
        )}

        <div className="relative flex items-center">
          {Icon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 dark:text-[#9ca3af]">
              <Icon className="h-4 w-4" />
            </div>
          )}

          {prefix && (
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-medium text-slate-600 dark:text-[#9ca3af]">
              {prefix}
            </span>
          )}

          <input
            ref={ref}
            id={name}
            name={name}
            type={inputType}
            value={value ?? ''}
            onChange={onChange}
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={Boolean(error)}
            className={`
              h-10 w-full rounded-md border
              bg-white
              text-sm text-slate-900
              placeholder:!text-slate-500
              dark:bg-[#242424]
              dark:text-[#f5f5f5]
              dark:placeholder:!text-[#9ca3af]
              transition-colors duration-150
              focus:bg-white
              dark:focus:bg-[#242424]
              focus:outline-none
              focus:ring-2
              ${
                error
                  ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 hover:border-slate-400 focus:border-orange-500 focus:ring-orange-500/20 dark:border-[#383838] dark:hover:border-[#4b4b4b]'
              }
              ${
                disabled
                  ? 'cursor-not-allowed bg-slate-100 text-slate-500 opacity-75 dark:bg-[#1a1a1a]'
                  : ''
              }
              ${Icon ? 'pl-9' : prefix ? 'pl-8' : 'pl-3'}
              ${isPassword || suffix ? 'pr-9' : 'pr-3'}
              ${className}
            `}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 transition-colors hover:text-orange-600 dark:text-[#9ca3af]"
              aria-label={
                showPassword ? 'Hide password' : 'Show password'
              }
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          )}

          {suffix && !isPassword && (
            <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-xs font-medium text-slate-600 dark:text-[#9ca3af]">
              {suffix}
            </span>
          )}
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}

        {!error && helperText && (
          <p className="text-xs text-slate-600 dark:text-[#9ca3af]">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;