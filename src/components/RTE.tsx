import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

export interface RTEProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label?: string;
  defaultValue?: string;
}

export default function RTE<T extends FieldValues>({
  name,
  control,
  label,
  defaultValue = '',
}: RTEProps<T>) {
  return (
    <div className="w-full">
      {label && <label className="inline-block mb-1 pl-1">{label}</label>}
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue as T[Path<T>]}
        render={({ field }) => (
          <textarea
            {...field}
            rows={14}
            className="w-full rounded-lg border border-secondary-200 bg-white p-3 font-mono text-sm text-secondary-900 outline-none focus:border-primary-500"
          />
        )}
      />
    </div>
  );
}
