import { useEffect, useRef } from 'react';
import { useAppStore, useT } from './useAppStore';
import { apiService } from '../services/api';

const VPA_POOL = [
  { name: 'Priya S.', vpa: 'priya•••582@ptyes' },
  { name: 'Rahul K.', vpa: 'rahul.k•••21@okaxis' },
  { name: 'Sana M.', vpa: 'sana•••07@paytm' },
  { name: 'Vikram', vpa: 'vikram•••44@ybl' },
  { name: 'Joshi Aunty', vpa: 'aunty.j•••12@okhdfcbank' },
  { name: 'Mohammed I.', vpa: 'mo.grab•••90@ptyes' },
  { name: 'Deepa', vpa: 'deepa•••33@paytm' },
  { name: 'Raju (Auto)', vpa: 'auto.wala•••77@ybl' },
];

export function useSimulation() {
  const t = useT();
  const simEnabled = useAppStore((s) => s.simEnabled);
  const offerStatus = useAppStore((s) => s.offerStatus);
  const lastIdx = useRef(-1);

  // Probe backend on startup
  useEffect(() => {
    apiService.probeHealth();
  }, []);

  // Live payment ticker every 9 seconds
  useEffect(() => {
    if (!simEnabled) return;

    const timer = setInterval(async () => {
      const store = useAppStore.getState();

      // If backend is live, also insert a real transaction into SQLite so DB stays fresh
      if (store.backendLive) {
        const simRes = await apiService.simulateBackendPayment();
        const tx = simRes.data;
        if (tx) {
          store.pushPayment({
            id: `tx-${tx.id}-${Date.now()}`,
            name: tx.item_name,
            vpa: `${tx.customer_id.slice(0, 6)}•••@ptyes`,
            amount: Math.round(tx.amount),
            timestamp: 'just now',
            isNew: true,
          });
          if (tx.amount >= 500) {
            store.showToast(`${t('t.bigPay')} +₹${Math.round(tx.amount)}`, 'ok');
          }
          return;
        }
      }

      // Offline simulation fallback
      let idx = Math.floor(Math.random() * VPA_POOL.length);
      if (idx === lastIdx.current) idx = (idx + 1) % VPA_POOL.length;
      lastIdx.current = idx;
      const person = VPA_POOL[idx];
      const amount = 25 + Math.floor(Math.random() * 240);

      store.pushPayment({
        id: `sim-${Date.now()}-${idx}`,
        name: person.name,
        vpa: person.vpa,
        amount,
        timestamp: 'just now',
        isNew: true,
      });
    }, 9000);

    return () => clearInterval(timer);
  }, [simEnabled]);

  // Offer redemption loop every 2.4s when offer is running
  useEffect(() => {
    if (offerStatus !== 'running') return;

    const timer = setInterval(() => {
      const store = useAppStore.getState();
      if (store.offerStatus !== 'running') return;

      const gain = 38 + Math.floor(Math.random() * 70);
      store.incrementOfferRedemption(gain);

      const updated = useAppStore.getState();
      if (updated.offerRedemptions >= 41) {
        updated.finishOffer();
        updated.showToast(t('t.offerOn'), 'ok');
      }
    }, 2400);

    return () => clearInterval(timer);
  }, [offerStatus]);
}
