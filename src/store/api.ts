const BASE = '/api';

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  me: () => req<import('../types').MeResponse>('GET', '/me'),

  workspaces: {
    list:   ()                                                           => req<import('../types').Workspace[]>('GET', '/workspaces'),
    create: (b: Partial<import('../types').Workspace>)                   => req<import('../types').Workspace>('POST', '/workspaces', b),
    update: (id: string, b: Partial<import('../types').Workspace>)       => req<import('../types').Workspace>('PUT', `/workspaces/${id}`, b),
    delete: (id: string)                                                 => req<void>('DELETE', `/workspaces/${id}`),
  },

  shareClasses: {
    list:   (workspaceId: string)                                                              => req<import('../types').ShareClass[]>('GET', `/workspaces/${workspaceId}/share-classes`),
    create: (workspaceId: string, b: Partial<import('../types').ShareClass>)                   => req<import('../types').ShareClass>('POST', `/workspaces/${workspaceId}/share-classes`, b),
    update: (workspaceId: string, id: string, b: Partial<import('../types').ShareClass>)       => req<import('../types').ShareClass>('PUT', `/workspaces/${workspaceId}/share-classes/${id}`, b),
    delete: (workspaceId: string, id: string)                                                  => req<void>('DELETE', `/workspaces/${workspaceId}/share-classes/${id}`),
  },

  rounds: {
    list:   (workspaceId: string)                                                         => req<import('../types').Round[]>('GET', `/workspaces/${workspaceId}/rounds`),
    create: (workspaceId: string, b: Partial<import('../types').Round>)                   => req<import('../types').Round>('POST', `/workspaces/${workspaceId}/rounds`, b),
    update: (workspaceId: string, id: string, b: Partial<import('../types').Round>)       => req<import('../types').Round>('PUT', `/workspaces/${workspaceId}/rounds/${id}`, b),
    delete: (workspaceId: string, id: string)                                             => req<void>('DELETE', `/workspaces/${workspaceId}/rounds/${id}`),
  },

  stakeholders: {
    list:   (workspaceId: string)                                                               => req<import('../types').Stakeholder[]>('GET', `/workspaces/${workspaceId}/stakeholders`),
    create: (workspaceId: string, b: Partial<import('../types').Stakeholder>)                   => req<import('../types').Stakeholder>('POST', `/workspaces/${workspaceId}/stakeholders`, b),
    update: (workspaceId: string, id: string, b: Partial<import('../types').Stakeholder>)       => req<import('../types').Stakeholder>('PUT', `/workspaces/${workspaceId}/stakeholders/${id}`, b),
    delete: (workspaceId: string, id: string)                                                   => req<void>('DELETE', `/workspaces/${workspaceId}/stakeholders/${id}`),
  },

  holdings: {
    list:   (workspaceId: string)                                                            => req<import('../types').Holding[]>('GET', `/workspaces/${workspaceId}/holdings`),
    create: (workspaceId: string, b: Partial<import('../types').Holding>)                    => req<import('../types').Holding>('POST', `/workspaces/${workspaceId}/holdings`, b),
    update: (workspaceId: string, id: string, b: Partial<import('../types').Holding>)        => req<import('../types').Holding>('PUT', `/workspaces/${workspaceId}/holdings/${id}`, b),
    delete: (workspaceId: string, id: string)                                                => req<void>('DELETE', `/workspaces/${workspaceId}/holdings/${id}`),
  },
};
