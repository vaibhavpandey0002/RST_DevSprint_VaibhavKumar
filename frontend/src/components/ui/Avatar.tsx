const GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-cyan-500 to-blue-600',
  'from-emerald-500 to-teal-600',
  'from-fuchsia-500 to-pink-600',
  'from-amber-500 to-orange-600',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function Avatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const gradient = GRADIENTS[hashString(name) % GRADIENTS.length];
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs rounded-xl'
      : size === 'lg'
        ? 'h-12 w-12 text-base rounded-2xl'
        : 'h-9 w-9 text-xs rounded-xl';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br ${gradient} font-bold text-white shadow-sm ${sizeClass}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
