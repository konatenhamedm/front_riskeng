import { useQuery } from '@tanstack/react-query'
import { api, type Page } from './api'
import type { ActivityModule, Organization, QuestionnaireVersion, Site, Theme, User } from './types'

const all = async <T,>(path: string, params: Record<string, string> = {}) => (await api.get<Page<T>>(path, { page_size: 500, ...params })).results

export const useOrganizationsAll = () => useQuery({ queryKey: ['organizations', 'all'], queryFn: () => all<Organization>('/directory/organizations/') })
export const useSitesAll = () => useQuery({ queryKey: ['sites', 'all'], queryFn: () => all<Site>('/directory/sites/') })
export const useUsersAll = () => useQuery({ queryKey: ['users'], queryFn: () => all<User>('/auth/users/') })
export const useThemes = () => useQuery({ queryKey: ['themes'], queryFn: () => api.get<Theme[]>('/catalogue/themes/') })
export const useModules = () => useQuery({ queryKey: ['modules'], queryFn: () => api.get<ActivityModule[]>('/catalogue/modules/') })
export const useVersions = () => useQuery({ queryKey: ['versions'], queryFn: () => api.get<QuestionnaireVersion[]>('/catalogue/versions/') })
