import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
} from 'react-native';
import {
  RecurringRule,
  UUID,
  buildSmartPattern,
  createUUID,
  expandRule,
  formatDate,
  parseDate,
} from '@vereinskalender/shared';
import { useCalendar } from '../hooks/useCalendar';

const WEEKDAYS = [
  { key: 'MO', name: 'Mo' },
  { key: 'TU', name: 'Di' },
  { key: 'WE', name: 'Mi' },
  { key: 'TH', name: 'Do' },
  { key: 'FR', name: 'Fr' },
  { key: 'SA', name: 'Sa' },
  { key: 'SU', name: 'So' },
];

const WEEKDAY_NAMES: Record<string, string> = {
  MO: 'Montag',
  TU: 'Dienstag',
  WE: 'Mittwoch',
  TH: 'Donnerstag',
  FR: 'Freitag',
  SA: 'Samstag',
  SU: 'Sonntag',
};

const OCCURRENCES = [
  { value: 1, label: 'Erstes' },
  { value: 2, label: 'Zweites' },
  { value: 3, label: 'Drittes' },
  { value: 4, label: 'Viertes' },
  { value: 5, label: 'Fünftes' },
  { value: -1, label: 'Letztes' },
];

const MONTHS = [
  'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
  'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez',
];

export function RuleBuilderScreen() {
  const calendar = useCalendar();
  const year = new Date().getFullYear();

  const [occurrence, setOccurrence] = useState(1);
  const [weekday, setWeekday] = useState('TH');
  const [selectedMonths, setSelectedMonths] = useState<number[]>([1, 3, 5]);
  const [skipHolidays, setSkipHolidays] = useState(false);

  const toggleMonth = (m: number) =>
    setSelectedMonths((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );

  const pattern = useMemo(
    () =>
      buildSmartPattern({
        type: 'nth_weekday_months',
        nthOccurrence: occurrence,
        weekday,
        selectedMonths: [...selectedMonths].sort((a, b) => a - b),
        skipHolidays,
      }),
    [occurrence, weekday, selectedMonths, skipHolidays]
  );

  // Live preview of the concrete dates this rule produces for the current year.
  const previewDates = useMemo(() => {
    if (selectedMonths.length === 0) return [];
    const rule: RecurringRule = {
      id: createUUID('preview'),
      type: 'custom',
      pattern,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      exceptions: [],
      frequency: 1,
      createdAt: 0,
      updatedAt: 0,
    };
    return expandRule(rule, year);
  }, [pattern, selectedMonths.length, year]);

  const description = useMemo(() => {
    const occ = OCCURRENCES.find((o) => o.value === occurrence)?.label ?? '';
    const day = WEEKDAY_NAMES[weekday] ?? '';
    const months = [...selectedMonths]
      .sort((a, b) => a - b)
      .map((m) => MONTHS[m - 1])
      .join(', ');
    return `${occ} ${day} in: ${months || '—'}${skipHolidays ? ' (Feiertage überspringen)' : ''}`;
  }, [occurrence, weekday, selectedMonths, skipHolidays]);

  const save = async () => {
    if (selectedMonths.length === 0) {
      Alert.alert('Regel', 'Bitte mindestens einen Monat auswählen.');
      return;
    }
    await calendar.addRule({
      type: 'custom',
      pattern,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      frequency: 1,
    });
    Alert.alert('Regel gespeichert', description);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Occurrence */}
      <Text style={styles.label}>Vorkommen</Text>
      <View style={styles.chipWrap}>
        {OCCURRENCES.map((occ) => (
          <TouchableOpacity
            key={occ.value}
            style={[styles.chip, occurrence === occ.value && styles.chipActive]}
            onPress={() => setOccurrence(occ.value)}
          >
            <Text style={[styles.chipText, occurrence === occ.value && styles.chipTextActive]}>
              {occ.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Weekday */}
      <Text style={styles.label}>Wochentag</Text>
      <View style={styles.chipWrap}>
        {WEEKDAYS.map((d) => (
          <TouchableOpacity
            key={d.key}
            style={[styles.chip, weekday === d.key && styles.chipActive]}
            onPress={() => setWeekday(d.key)}
          >
            <Text style={[styles.chipText, weekday === d.key && styles.chipTextActive]}>
              {d.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Months */}
      <Text style={styles.label}>Monate</Text>
      <View style={styles.chipWrap}>
        {MONTHS.map((name, i) => {
          const m = i + 1;
          const active = selectedMonths.includes(m);
          return (
            <TouchableOpacity
              key={m}
              style={[styles.monthChip, active && styles.chipActive]}
              onPress={() => toggleMonth(m)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Skip holidays */}
      <View style={styles.switchRow}>
        <Text style={styles.label}>Feiertage überspringen</Text>
        <Switch value={skipHolidays} onValueChange={setSkipHolidays} />
      </View>

      {/* Preview */}
      <View style={styles.previewCard}>
        <Text style={styles.previewTitle}>Regel</Text>
        <Text style={styles.previewDesc}>{description}</Text>
        <Text style={styles.previewPattern}>{pattern}</Text>
        <Text style={styles.previewTitle}>Termine {year}</Text>
        {previewDates.length === 0 ? (
          <Text style={styles.empty}>Keine Termine</Text>
        ) : (
          <Text style={styles.previewDates}>
            {previewDates.map((d) => parseDate(d).toLocaleDateString('de-DE')).join('  ·  ')}
          </Text>
        )}
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={save}>
        <Text style={styles.saveText}>Regel speichern</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8, marginTop: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#eee',
  },
  monthChip: {
    width: 56,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#eee',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#2196F3' },
  chipText: { fontSize: 13, color: '#555', fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  previewCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginTop: 16,
  },
  previewTitle: { fontSize: 13, fontWeight: 'bold', color: '#666', marginBottom: 4, marginTop: 8 },
  previewDesc: { fontSize: 15, color: '#333', marginBottom: 4 },
  previewPattern: { fontSize: 12, color: '#999', fontFamily: 'monospace' },
  previewDates: { fontSize: 13, color: '#2196F3', lineHeight: 20 },
  empty: { fontSize: 13, color: '#999', fontStyle: 'italic' },
  saveButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  saveText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
