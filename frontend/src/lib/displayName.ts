export type DisplayUser = {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

export const getDisplayName = (user?: DisplayUser | null): string => {
  const metadataName = String(user?.user_metadata?.full_name ?? '').trim();
  if (metadataName && !/^test(nombre|cuenta|usuario)/i.test(metadataName)) return metadataName;

  const localPart = String(user?.email ?? '').split('@')[0];
  if (!localPart) return 'Usuario';

  const parts = localPart
    .replace(/[._-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter(part => !['andina', 'demo', 'test'].includes(part.toLowerCase()));

  if (!parts.length) return 'Usuario';
  return parts.map(part => part.charAt(0).toLocaleUpperCase('es-CL') + part.slice(1).toLocaleLowerCase('es-CL')).join(' ');
};
