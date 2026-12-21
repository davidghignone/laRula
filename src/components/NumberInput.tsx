import React, { useState, useEffect } from 'react';

interface NumberInputProps {
  value: number;
  onChange: (numero: number) => void;
  onSubmit: (numero: number) => void;
  disabled?: boolean;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onSubmit,
  disabled = false,
}) => {
  const [strValue, setStrValue] = useState('');

  // Limpiar el input automáticamente cuando App.tsx resetea el valor (ej. después de añadir)
  useEffect(() => {
    if (value === 0) {
      setStrValue('');
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    if (strValue !== '') {
      const num = parseInt(strValue, 10);
      if (num >= 0 && num <= 36) {
        onSubmit(num);
      }
      setStrValue(''); // Limpia la caja tras enviar
    }
  };

  // Validaciones para habilitar/deshabilitar el botón
  const parsedValue = parseInt(strValue, 10);
  const isValid = strValue !== '' && parsedValue >= 0 && parsedValue <= 36;

  return (
    <div className="flex items-center gap-3">
      <input
        type="number"
        min="0"
        max="36"
        value={strValue}
        onChange={(e) => setStrValue(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-32 rounded-xl border border-gray-500 bg-gray-900/50 px-4 py-2.5 text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
        placeholder="0-36"
        disabled={disabled}
      />
      <button
        onClick={handleSubmit}
        className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={disabled || !isValid}
      >
        Añadir
      </button>
    </div>
  );
};