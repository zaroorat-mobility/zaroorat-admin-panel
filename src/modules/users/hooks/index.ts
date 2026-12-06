import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api'
import UserService from '../services'
import { syncAuthenticatedUser } from '@/infrastructure/auth/session-refresh'
import { useAuthStore } from '@/store/auth.store'
import type { QueryParams } from '@/shared/types'
import type { UserFormData, UserEditFormData } from '../schemas'

export const useUsers = (params?: QueryParams) => {
  return useQuery({
    queryKey: ['users', 'list', params],
    queryFn: () => UserService.fetchUsers(params),
  })
}

export const useUser = (id: string) => {
  return useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: () => UserService.fetchUserById(id),
    enabled: !!id,
  })
}

export const useCreateUser = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: UserFormData) => UserService.createUser(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'assignable-roles'] })
    },
  })
}

export const useUpdateUser = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: UserEditFormData) => UserService.updateUser(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'detail', id] })
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'assignable-roles'] })
      if (useAuthStore.getState().user?.id === id) {
        void syncAuthenticatedUser()
      }
    },
  })
}

export const useDeleteUser = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => UserService.deleteUser(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'assignable-roles'] })
    },
  })
}

export const useResendUserInvite = () => {
  return useMutation({
    mutationFn: (id: string) => UserService.resendInvite(id),
  })
}

export const useAssignableRoles = (enabled = true) => {
  return useQuery({
    queryKey: ['users', 'assignable-roles'],
    queryFn: api.getAssignableRoles,
    enabled,
    staleTime: 60 * 1000,
  })
}
