import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  GermanHolidayConfig,
  HolidayType,
  REGION_NAMES,
  RegionCode,
  formatDate,
  getGermanHolidayDate,
  getHolidaysForRegion,
} from '@vereinskalender/shared';
import { useCalendar } from '../hooks/useCalendar';

function toHolidayType(config: GermanHolidayConfig): HolidayType {
  if (config.type === 'easter') return 'floating';
  if (config.type === 'region-specific') return 'regional';
  return 'fixed';
}

export function GermanHolidaysScreen() {
  const calendar = useCalendar();
  const [region, setRegion] = useState<RegionCode>('DE');
  const year = new Date().getFullYear();

  useFocusEffect(
    useCallback(() => {
      calendar.refresh();
    }, [calendar.refresh])
  );

  const regionHolidays = useMemo(() => getHolidaysForRegion(region), [region]);

  const isAdded = (config: GermanHolidayConfig) =>
    calendar.holidays.some((h) => h.region === region && h.name === config.nameDE);

  const addHoliday = async (config: GermanHolidayConfig) => {
    if (isAdded(config)) return;
    await calendar.addHoliday({
      name: config.nameDE,
      region,
      type: toHolidayType(config),
      pattern: config.pattern,
    });
  };

  const addAll = async () => {
    const toAdd = regionHolidays.filter((c) => !isAdded(c));
    if (toAdd.length === 0) {
      Alert.alert('Feiertage', 'Alle Feiertage dieser Region sind bereits hinzugefügt.');
      return;
    }
    for (const config of toAdd) {
      await addHoliday(config);
    }
    Alert.alert('Feiertage', `${toAdd.length} Feiertag(e) hinzugefügt.`);
  };

  const addedCount = regionHolidays.filter(isAdded).length;

  return (
    <View style={styles.container}>
      {/* Region chips */}
      <View style={styles.regionBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {Object.entries(REGION_NAMES).map(([code, name]) => {
            const active = code === region;
            return (
              <TouchableOpacity
                key={code}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setRegion(code as RegionCode)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {code === 'DE' ? 'Bund' : code}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <Text style={styles.regionName}>{REGION_NAMES[region]}</Text>
      <Text style={styles.subtitle}>
        {addedCount}/{regionHolidays.length} hinzugefügt · Vorschau {year}
      </Text>

      <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 16 }}>
        {regionHolidays.map((config) => {
          const date = getGermanHolidayDate(config, year);
          const added = isAdded(config);
          return (
            <TouchableOpacity
              key={config.id}
              style={styles.row}
              onPress={() => addHoliday(config)}
              disabled={added}
            >
              <View style={styles.rowInfo}>
                <Text style={styles.holidayName}>{config.nameDE}</Text>
                <Text style={styles.holidayDate}>
                  {date ? formatDate(date) : 'Datum unbekannt'}
                </Text>
              </View>
              <Text style={[styles.action, added && styles.actionAdded]}>
                {added ? '✓ Hinzugefügt' : '+ Hinzufügen'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <TouchableOpacity style={styles.addAllButton} onPress={addAll}>
        <Text style={styles.addAllText}>Alle Feiertage übernehmen</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  regionBar: {
    backgroundColor: '#fff',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginHorizontal: 4,
    borderRadius: 16,
    backgroundColor: '#eee',
  },
  chipActive: { backgroundColor: '#2196F3' },
  chipText: { fontSize: 13, color: '#555', fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  regionName: { fontSize: 18, fontWeight: 'bold', color: '#333', paddingHorizontal: 16, paddingTop: 12 },
  subtitle: { fontSize: 12, color: '#999', paddingHorizontal: 16, paddingBottom: 8 },
  list: { flex: 1, paddingHorizontal: 12 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowInfo: { flex: 1 },
  holidayName: { fontSize: 15, fontWeight: '600', color: '#333' },
  holidayDate: { fontSize: 13, color: '#666', marginTop: 2 },
  action: { fontSize: 13, color: '#2196F3', fontWeight: '600' },
  actionAdded: { color: '#4CAF50' },
  addAllButton: {
    backgroundColor: '#2196F3',
    padding: 16,
    alignItems: 'center',
  },
  addAllText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
