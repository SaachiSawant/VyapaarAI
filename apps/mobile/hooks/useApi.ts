import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../services/api';
import { useAppStore } from './useAppStore';

export function useSummaryQuery() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: async () => {
      const res = await apiService.fetchSummary();
      if (res.live && res.data.revenue > 0) {
        useAppStore.getState().setMetricsFromApi({
          revenue: res.data.revenue,
          customers: res.data.customers,
        });
      }
      return res;
    },
    refetchInterval: 9000,
    staleTime: 5000,
  });
}

export function useAlertsQuery() {
  return useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiService.fetchInventoryAlerts(),
    refetchInterval: 20000,
    staleTime: 10000,
  });
}

export function useInventoryQuery() {
  return useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiService.fetchInventory(),
    refetchInterval: 30000,
  });
}

export function useCreditQuery() {
  return useQuery({
    queryKey: ['credit'],
    queryFn: () => apiService.fetchCreditScore(),
    staleTime: 15000,
  });
}

export function useAuditQuery() {
  return useQuery({
    queryKey: ['audit'],
    queryFn: () => apiService.fetchAuditLog(),
    refetchInterval: 15000,
  });
}

export function useDigestQuery() {
  return useQuery({
    queryKey: ['digest'],
    queryFn: () => apiService.fetchMorningDigest(),
    staleTime: 30000,
  });
}

export function useSettlementDetectiveQuery() {
  return useQuery({
    queryKey: ['settlements'],
    queryFn: () => apiService.fetchSettlementDetective(),
    staleTime: 15000,
  });
}

export function useKhataQuery() {
  return useQuery({
    queryKey: ['khata'],
    queryFn: () => apiService.fetchKhata(),
    staleTime: 10000,
  });
}

export function useExceptionsQuery() {
  return useQuery({
    queryKey: ['exceptions'],
    queryFn: () => apiService.fetchPaymentExceptions(),
    staleTime: 10000,
  });
}

export function useStoreIntelligenceQuery() {
  return useQuery({
    queryKey: ['intelligence'],
    queryFn: () => apiService.fetchStoreIntelligence(),
    staleTime: 10000,
  });
}

export function useAnalyzeAgentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiService.analyzeWithAgent(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['audit'] });
      qc.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

export function useConfirmActionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { actionType: string; actionData: Record<string, any> }) =>
      apiService.confirmAgentAction(vars.actionType, vars.actionData),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['audit'] });
      qc.invalidateQueries({ queryKey: ['credit'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
  });
}
