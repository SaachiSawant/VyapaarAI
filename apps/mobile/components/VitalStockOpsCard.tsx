import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { formatINR, useAppStore } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import {
  apiService,
  ClosingCountResponseDTO,
  ParchiOcrResponseDTO,
  StoreIntelligenceDTO,
  VoiceBillResponseDTO,
} from '../services/api';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';

type OpsTab = 'parchi' | 'bill' | 'closing';

interface VitalStockOpsCardProps {
  intelligence?: StoreIntelligenceDTO;
  onRefreshAll: () => void;
}

export function VitalStockOpsCard({ intelligence, onRefreshAll }: VitalStockOpsCardProps) {
  const { colors } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const showToast = useAppStore((s) => s.showToast);

  const [tab, setTab] = useState<OpsTab>('parchi');
  const [busy, setBusy] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  // Mode 1: Parchi OCR state
  const [billText, setBillText] = useState('');
  const [lastParchi, setLastParchi] = useState<ParchiOcrResponseDTO | null>(null);

  // Mode 2: Voice Bill state
  const [billInput, setBillInput] = useState('');

  const { recording, toggleRecording: handleVoiceBillRecord } = useVoiceRecorder({
    onRecorded: async (uri) => {
      setBusy(true);
      setOpError(null);
      try {
        const res = await apiService.createVoiceBill({ audioUri: uri });
        if (res.live && res.data) {
          setLastVoiceBill(res.data);
          onRefreshAll();
          showToast(res.data.message, 'ok');
        } else {
          const msg = res.error || 'Could not parse voice bill';
          setOpError(msg);
          showToast(msg, 'warn');
        }
      } finally {
        setBusy(false);
      }
    },
    onPermissionDenied: () => showToast('Mic permission denied — type bill below', 'warn'),
    onError: () => showToast('Mic unavailable — type Voice Bill phrase below', 'warn'),
  });
  const [lastVoiceBill, setLastVoiceBill] = useState<VoiceBillResponseDTO | null>(null);

  // Mode 3: Closing sync state
  const [customCounts, setCustomCounts] = useState<Record<string, string>>({});
  const [lastClosing, setLastClosing] = useState<ClosingCountResponseDTO | null>(null);

  const perishables = intelligence?.tracked_perishables ?? [];

  const handlePickBillPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(
          lang === 'hi' ? 'फ़ोटो अनुमति दें या नीचे Sample Parchi चुनें' : 'Allow photo permission or tap Sample Parchi',
          'warn'
        );
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];
      setBusy(true);
      const res = await apiService.ingestParchiBill({
        imageUri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
      });
      setBusy(false);
      if (res.live && res.data) {
        setLastParchi(res.data);
        onRefreshAll();
        showToast(res.data.message, 'ok');
      } else {
        showToast(res.error || 'Could not parse bill image', 'warn');
      }
    } catch {
      setBusy(false);
      showToast('Photo picker unavailable — try Sample Parchi below', 'warn');
    }
  };

  const handleSampleOrTextParchi = async (useSample: boolean) => {
    if (busy) return;
    setBusy(true);
    const res = await apiService.ingestParchiBill(
      useSample ? { useSample: true } : { billText: billText.trim() }
    );
    setBusy(false);
    if (res.live && res.data) {
      if (!useSample) setBillText('');
      setLastParchi(res.data);
      onRefreshAll();
      showToast(res.data.message, 'ok');
    } else {
      showToast(res.error || 'Backend unavailable for Parchi OCR', 'warn');
    }
  };



  const handleVoiceBillText = async (phrase: string) => {
    const clean = phrase.trim();
    if (!clean || busy) return;
    setBusy(true);
    setOpError(null);
    const res = await apiService.createVoiceBill({ transcript: clean });
    setBusy(false);
    if (res.live && res.data) {
      setBillInput('');
      setLastVoiceBill(res.data);
      onRefreshAll();
      showToast(res.data.message, 'ok');
    } else {
      const msg = res.error || 'Could not parse voice bill';
      setOpError(msg);
      showToast(msg, 'warn');
    }
  };

  const handleClosingTap = async (sku: string, qty: number) => {
    if (busy || Number.isNaN(qty) || qty < 0) return;
    setBusy(true);
    const res = await apiService.submitClosingCount(sku, qty);
    setBusy(false);
    if (res.live && res.data) {
      setLastClosing(res.data);
      onRefreshAll();
      showToast(`✓ ${res.data.formula_text}`, 'ok');
    } else {
      showToast('Connect backend to sync closing count', 'warn');
    }
  };

  const sampleVoiceBill = 'Rohit ko 2 Amul Milk aur 1 Bread';

  return (
    <Card style={styles.card}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {lang === 'hi'
              ? 'ज़रूरी सामान (80/20 Vital Perishables)'
              : '80/20 Vital Perishables (Track A)'}
          </Text>
          <Text style={[styles.sub, { color: colors.faint }]}>
            {lang === 'hi'
              ? 'सुबह पर्ची OCR · दिन में Voice बिल · रात 9:30 गिनती'
              : 'Morning Parchi OCR · Voice Bill OUT · 9:30 PM Closing Sync'}
          </Text>
        </View>
        <Chip variant="cyan" label={`${perishables.length} SKUs`} />
      </View>

      {/* 3 Track-A Step Tabs */}
      <View style={styles.tabRow}>
        {[
          { id: 'parchi' as OpsTab, label: lang === 'hi' ? '1. पर्ची IN' : '1. Parchi IN' },
          { id: 'bill' as OpsTab, label: lang === 'hi' ? '2. Voice बिल' : '2. Voice Bill' },
          { id: 'closing' as OpsTab, label: lang === 'hi' ? '3. रात गिनती' : '3. 9:30 PM Sync' },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setTab(item.id);
                setOpError(null);
              }}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.tabTxt, { color: active ? '#FFFFFF' : colors.sub }]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* TAB 1: PARCHI PHOTO OCR (STOCK IN) */}
      {tab === 'parchi' && (
        <View style={styles.tabBody}>
          <View style={styles.actionRow}>
            <Pressable
              onPress={handlePickBillPhoto}
              disabled={busy}
              style={[styles.opBtn, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
            >
              <Ionicons name="camera-outline" size={15} color={colors.accent} />
              <Text style={[styles.opBtnTxt, { color: colors.accent }]}>
                {busy ? 'Reading…' : lang === 'hi' ? 'पर्ची फ़ोटो (Gemini)' : 'Bill Photo OCR'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleSampleOrTextParchi(true)}
              disabled={busy}
              style={[styles.opBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="receipt-outline" size={15} color={colors.text} />
              <Text style={[styles.opBtnTxt, { color: colors.text }]}>
                {lang === 'hi' ? 'Amul पर्ची डालें' : 'Sample Amul Parchi'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={billText}
              onChangeText={setBillText}
              placeholder={
                lang === 'hi'
                  ? 'या लिखें: Amul Milk - Qty: 60 @ Rs 28'
                  : 'Or paste challan line: Amul Milk - Qty: 60 @ Rs 28'
              }
              placeholderTextColor={colors.faint}
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
              ]}
            />
            <Pressable
              onPress={() => handleSampleOrTextParchi(false)}
              disabled={busy || !billText.trim()}
              style={[
                styles.goBtn,
                { backgroundColor: colors.primary, opacity: busy || !billText.trim() ? 0.5 : 1 },
              ]}
            >
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </Pressable>
          </View>

          {lastParchi && (
            <View style={[styles.resBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
              <Text style={[styles.resTitle, { color: colors.success }]}>
                ✓ {lastParchi.supplier_name} · {lastParchi.ocr_provider} · {formatINR(lastParchi.total_bill_amount)}
              </Text>
              {lastParchi.items_extracted.map((it) => (
                <Text key={it.sku} style={[styles.resLine, { color: colors.text }]}>
                  • {it.item_name}: +{it.qty} pcs · ₹{it.unit_cost} · Exp +{it.shelf_life_days}d
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      {/* TAB 2: VOICE BILL OUT + DYNAMIC QR */}
      {tab === 'bill' && (
        <View style={styles.tabBody}>
          <View style={styles.inputRow}>
            <Pressable
              onPress={handleVoiceBillRecord}
              style={[
                styles.micBtn,
                {
                  backgroundColor: recording ? colors.error : colors.accentSoft,
                  borderColor: recording ? colors.error : colors.accent,
                },
              ]}
            >
              <Ionicons
                name={recording ? 'stop' : 'mic'}
                size={18}
                color={recording ? '#FFFFFF' : colors.accent}
              />
            </Pressable>
            <TextInput
              value={billInput}
              onChangeText={setBillInput}
              placeholder={
                recording
                  ? 'Listening… tap stop'
                  : lang === 'hi'
                  ? 'बोलें: Rohit ko 2 Amul Milk, 1 Bread'
                  : 'Speak/type: Rohit ko 2 Amul Milk, 1 Bread'
              }
              placeholderTextColor={colors.faint}
              onSubmitEditing={() => handleVoiceBillText(billInput)}
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
              ]}
            />
            <Pressable
              onPress={() => handleVoiceBillText(billInput)}
              disabled={busy || !billInput.trim()}
              style={[
                styles.goBtn,
                { backgroundColor: colors.primary, opacity: busy || !billInput.trim() ? 0.5 : 1 },
              ]}
            >
              <Ionicons name="qr-code" size={16} color="#FFFFFF" />
            </Pressable>
          </View>

          <Pressable
            onPress={() => handleVoiceBillText(sampleVoiceBill)}
            disabled={busy}
            style={[styles.samplePill, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="flash-outline" size={12} color={colors.accent} />
            <Text style={[styles.sampleTxt, { color: colors.sub }]} numberOfLines={1}>
              Try: &ldquo;{sampleVoiceBill}&rdquo;
            </Text>
          </Pressable>

          {lastVoiceBill && (
            <View style={[styles.resBox, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
              <Text style={[styles.resTitle, { color: colors.accent }]}>
                ✓ {lastVoiceBill.order_id} · {lastVoiceBill.customer_name} · {formatINR(lastVoiceBill.total_amount)} ({lastVoiceBill.is_udhar ? 'Udhar' : 'Dynamic QR'})
              </Text>
              <Text style={[styles.resLine, { color: colors.faint }]}>
                Heard: &ldquo;{lastVoiceBill.transcript}&rdquo; ({lastVoiceBill.stt_provider})
              </Text>
              {lastVoiceBill.items.map((l) => (
                <Text key={l.sku} style={[styles.resLine, { color: colors.text }]}>
                  • {l.qty}× {l.item_name} @ ₹{l.unit_price} = ₹{l.line_total} (Left: {l.remaining_stock})
                </Text>
              ))}
              <Pressable
                onPress={() => Linking.openURL(lastVoiceBill.dynamic_upi_uri).catch(() => {})}
                style={[styles.upiBtn, { borderColor: colors.accent, backgroundColor: colors.surface }]}
              >
                <Ionicons name="qr-code-outline" size={13} color={colors.accent} />
                <Text style={[styles.qrUri, { color: colors.accent, flex: 1, marginTop: 0 }]} numberOfLines={1}>
                  Paytm UPI · {lastVoiceBill.dynamic_upi_uri}
                </Text>
              </Pressable>
            </View>
          )}

          {opError && (
            <View style={[styles.resBox, { backgroundColor: colors.surface, borderColor: colors.error }]}>
              <Text style={[styles.resLine, { color: colors.error }]}>{opError}</Text>
            </View>
          )}
        </View>
      )}

      {/* TAB 3: 9:30 PM CLOSING GROUND-TRUTH SYNC */}
      {tab === 'closing' && (
        <View style={styles.tabBody}>
          <Text style={[styles.formulaHint, { color: colors.sub }]}>
            {lang === 'hi'
              ? 'फ़ॉर्मूला: बिका माल = सुबह स्टॉक + पर्ची − रात की गिनती'
              : 'Formula: Sold Today = Opening + Parchi In − Closing Count'}
          </Text>
          {perishables.slice(0, 6).map((item) => {
            const customVal = parseInt(customCounts[item.sku] || '', 10);
            return (
              <View key={item.sku} style={[styles.closeRow, { borderTopColor: colors.border }]}>
                <View style={styles.closeHead}>
                  <Text style={[styles.closeName, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.closeMeta, { color: colors.faint }]}>
                    Open {item.opening_qty ?? 0} + Parchi {item.parchi_in_qty ?? 0} · Now {item.stock_qty}
                  </Text>
                </View>
                <View style={styles.chipsRow}>
                  {[0, 5, 8, 12].map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => handleClosingTap(item.sku, q)}
                      style={[styles.qtyChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <Text style={[styles.qtyTxt, { color: colors.text }]}>{q}</Text>
                    </Pressable>
                  ))}
                  <TextInput
                    value={customCounts[item.sku] || ''}
                    onChangeText={(v) => setCustomCounts((p) => ({ ...p, [item.sku]: v }))}
                    keyboardType="numeric"
                    placeholder="#"
                    placeholderTextColor={colors.faint}
                    onSubmitEditing={() => {
                      if (!Number.isNaN(customVal)) handleClosingTap(item.sku, customVal);
                    }}
                    style={[
                      styles.qtyInput,
                      { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                  <Pressable
                    onPress={() => {
                      if (!Number.isNaN(customVal)) handleClosingTap(item.sku, customVal);
                    }}
                    disabled={busy || Number.isNaN(customVal)}
                    style={[
                      styles.qtyChip,
                      {
                        backgroundColor: Number.isNaN(customVal) ? colors.surface : colors.primary,
                        borderColor: Number.isNaN(customVal) ? colors.border : colors.primary,
                      },
                    ]}
                  >
                    <Text style={[styles.qtyTxt, { color: Number.isNaN(customVal) ? colors.faint : '#FFFFFF' }]}>
                      Sync
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          {lastClosing && (
            <View style={[styles.resBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
              <Text style={[styles.resTitle, { color: colors.success }]}>
                ✓ {lastClosing.item_name}: {lastClosing.formula_text}
              </Text>
              <Text style={[styles.resLine, { color: colors.text }]}>{lastClosing.expiry_risk_note}</Text>
            </View>
          )}
        </View>
      )}

      {/* Multi-Month & Working vs Not Working Summary */}
      {intelligence && (
        <View style={[styles.intelFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.intelTxt, { color: colors.sub }]}>
            {lang === 'hi' ? 'चालू डेटा स्रोत:' : 'Live Inputs:'}{' '}
            <Text style={{ color: colors.text, fontFamily: FontFamily.uiBold }}>
              Paytm Ledger ({intelligence.monthly_trends.length}m / {intelligence.yearly_trends.length}y) + Parchi/Closing
            </Text>
          </Text>
          <Text style={[styles.intelTxt, { color: colors.faint }]}>
            Peak: {intelligence.peak_hour_label} · Slow: {intelligence.slow_hour_label}
            {intelligence.whats_working[0]
              ? ` · Top: ${intelligence.whats_working[0].name}`
              : ''}
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
    marginTop: 2,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  tabTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11,
  },
  tabBody: {
    marginTop: 12,
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  opBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  opBtnTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontFamily: FontFamily.uiMedium,
    fontSize: 12,
  },
  goBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  sampleTxt: {
    flex: 1,
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
  },
  resBox: {
    padding: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 3,
  },
  resTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11.5,
  },
  resLine: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
  },
  qrUri: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    marginTop: 2,
  },
  upiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  formulaHint: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 11,
  },
  closeRow: {
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  closeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  closeName: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
  },
  closeMeta: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 10.5,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  qtyTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  qtyInput: {
    width: 48,
    height: 30,
    borderRadius: Radius.sm,
    borderWidth: 1,
    textAlign: 'center',
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  intelFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  intelTxt: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 10.5,
  },
});
