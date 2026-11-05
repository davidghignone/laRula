/**
 * NumberInput - Componente para ingresar un número de ruleta (0-36).
 * Permite escribir un número y disparar las funciones de análisis.
 * Simula la entrada que recibiría el scraper desde Chrome.
 */
import React, { useState } from 'react';

interface NumberInputProps {
  /** Número actualmente en el campo de entrada */
  value: number;
  /** Callback cuando cambia el valor */
  onChange: (numero: number) => void;
  /** Callback cuando se envía el número (ej. hacer clic en "Añadir") */
  onSubmit: (numero: number) => void;
  /** Estado disabled del input */
  disabled?: boolean;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSubmit(value);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <input
        type="number"
        min="0"
        max="36"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        onKeyDown={handleKeyDown}
        className="w-32 rounded-xl border border-gray-500 bg-gray-900/50 px-4 py-2.5 text-white placeholder-gray-400 focus outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
        placeholder="0-36"
        disabled={disabled}
        aria-label="Número de ruleta (0-36)"
      />
      <button
        onClick={() => onSubmit(value)}
        className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={disabled || value < 0 || value > 36}
        title="Añadir número al historial"
      >
        Añadir
      </button>
    </div>
  );
};