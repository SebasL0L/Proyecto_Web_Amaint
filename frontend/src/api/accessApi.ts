import { apiRequest } from './httpClient';

export interface WorkspaceArea {
  id: number;
  nombre?: string;
  name?: string;
}

export interface WorkspaceApplication {
  codigo: string;
  nombre: string;
}

export interface WorkspaceMembership {
  membershipId: number;
  companyId: number;
  companyName: string;
  rut: string;
  role: string;
  areas: WorkspaceArea[];
  applications: WorkspaceApplication[];
}

export interface AvailableCompany {
  id: number;
  name: string;
  rut: string;
  areas: WorkspaceArea[];
  applications: WorkspaceApplication[];
}

export interface AccessRequestRow {
  id: number;
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  requestedRole: string;
  reason: string;
  createdAt: string;
  companyName: string;
  area: string;
  application: string;
  name?: string;
  email?: string;
  areaId?: number;
  applicationCode?: string;
}

export interface CompanyMember {
  membershipId: number;
  userId: string;
  name: string;
  email?: string;
  role: string;
  active: boolean;
  areas: WorkspaceArea[];
  applications: WorkspaceApplication[];
}

export interface CompanyAdministration {
  members: CompanyMember[];
  requests: AccessRequestRow[];
}

export const accessApi = {
  me: () => apiRequest<WorkspaceMembership[]>('/acceso/me'),
  companies: () => apiRequest<AvailableCompany[]>('/acceso/companies'),
  myRequests: () => apiRequest<AccessRequestRow[]>('/acceso/requests/mine'),
  request: (payload: {
    companyRut: string;
    areaId: number;
    applicationCode: string;
    requestedRole: string;
    reason: string;
  }) => apiRequest<{ id: number; status: string }>('/acceso/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  administration: (companyId: number) =>
    apiRequest<CompanyAdministration>(`/acceso/companies/${companyId}/admin`),
  decide: (requestId: number, status: 'APROBADA' | 'RECHAZADA') =>
    apiRequest<{ id: number; status: string }>(`/acceso/requests/${requestId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  updateMember: (companyId: number, membershipId: number, payload: {
    role: string;
    areaIds: number[];
    applicationCodes: string[];
  }) => apiRequest<{ membershipId: number; role: string; updated: boolean }>(
    `/acceso/companies/${companyId}/members/${membershipId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
  ),
};
