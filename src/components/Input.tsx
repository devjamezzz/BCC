"use client";
import { InputHTMLAttributes, forwardRef } from "react";
import { clsx } from "clsx";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const inputId = id ?? label;
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-steel-800">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={clsx(
            "w-full rounded-lg border px-3 py-2.5 text-sm text-steel-900 placeholder-steel-400 transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-safety-500 focus:border-safety-500",
            error
              ? "border-red-400 bg-red-50 focus:ring-red-400"
              : "border-steel-300 bg-white hover:border-steel-400",
            className
          )}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={
            error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
          }
          {...props}
        />
        {error && (
          <p id={`${inputId}-error`} className="text-xs text-red-600" role="alert">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${inputId}-hint`} className="text-xs text-steel-500">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
