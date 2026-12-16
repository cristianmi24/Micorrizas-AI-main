import { useEffect, useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type'> & { visibilityLabel?: string };

export default function PasswordInput({ id, value, className, visibilityLabel = 'contraseña', ...props }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (value === '') setVisible(false);
  }, [value]);

  return (
    <div className="password-input">
      <input {...props} id={id} value={value} type={visible ? 'text' : 'password'}
        className={`password-input-value ${className ?? ''}`} />
      <button type="button" className="password-visibility"
        aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${visibilityLabel}`}
        aria-controls={id} disabled={props.disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>
    </div>
  );
}
