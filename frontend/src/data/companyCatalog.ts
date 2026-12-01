export type CompanyDirectoryEntry = {
  name: string;
  sector: string;
  activeWorkspace: boolean;
  rut?: string;
};

export const COMPANY_DIRECTORY: CompanyDirectoryEntry[] = [
  { name: 'ANDINA', sector: 'Manufactura industrial', activeWorkspace: true, rut: 'DEMO001' },
  { name: 'CODELCO', sector: 'Minería', activeWorkspace: false },
  { name: 'SQM', sector: 'Minería y litio', activeWorkspace: false },
  { name: 'ENAP', sector: 'Energía', activeWorkspace: false },
  { name: 'CAP', sector: 'Acero y minería', activeWorkspace: false },
  { name: 'CMPC', sector: 'Forestal y celulosa', activeWorkspace: false },
  { name: 'ARAUCO', sector: 'Forestal y productos de madera', activeWorkspace: false },
  { name: 'COPEC', sector: 'Energía y distribución', activeWorkspace: false },
  { name: 'AGROSUPER', sector: 'Alimentos', activeWorkspace: false },
  { name: 'CCU', sector: 'Bebidas', activeWorkspace: false },
  { name: 'ENEL', sector: 'Energía eléctrica', activeWorkspace: false },
];

export const ACTIVE_COMPANY_NAME = 'ANDINA';
