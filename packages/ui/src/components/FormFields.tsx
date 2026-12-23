// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";

interface BaseFieldProps {
  id: string;
  label: string;
  error?: string;
}

export function TextInput({
  id,
  label,
  error,
  className = "",
  ...rest
}: BaseFieldProps & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-[#E8EDF2]">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        className={`mt-1.5 min-h-[42px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-sm text-[#E8EDF2] placeholder:text-[#94A3B8]/60 transition-colors focus:border-[#007A74] focus:outline-none focus:ring-2 focus:ring-[#007A74]/20 ${className}`}
      />
      {error && <p className="mt-1 text-xs text-[#EF4444]">{error}</p>}
    </div>
  );
}

export function SelectField({
  id,
  label,
  error,
  options,
  children,
  className = "",
  ...rest
}: BaseFieldProps & React.SelectHTMLAttributes<HTMLSelectElement> & { options?: Array<{ label: string; value: string }> }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-[#E8EDF2]">
        {label}
      </label>
      <select
        id={id}
        {...rest}
        className={`mt-1.5 min-h-[42px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-sm text-[#E8EDF2] transition-colors focus:border-[#007A74] focus:outline-none focus:ring-2 focus:ring-[#007A74]/20 ${className}`}
      >
        {children ??
          options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </select>
      {error && <p className="mt-1 text-xs text-[#EF4444]">{error}</p>}
    </div>
  );
}

export function TextAreaField({
  id,
  label,
  error,
  className = "",
  ...rest
}: BaseFieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-[#E8EDF2]">
        {label}
      </label>
      <textarea
        id={id}
        {...rest}
        className={`mt-1.5 w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-sm text-[#E8EDF2] placeholder:text-[#94A3B8]/60 transition-colors focus:border-[#007A74] focus:outline-none focus:ring-2 focus:ring-[#007A74]/20 ${className}`}
      />
      {error && <p className="mt-1 text-xs text-[#EF4444]">{error}</p>}
    </div>
  );
}

export const FormFields = {
  TextInput,
  SelectField,
  TextAreaField,
};
