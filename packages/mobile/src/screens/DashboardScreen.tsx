import React, { useCallback, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { CalendarEntry, Group, UUID, parseDate } from '@vereinskalender/shared';
import { useCalendar } from '../hooks/useCalendar';

const WEEKDAYS_DE = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
];

interface Analytics {
  totalEvents: number;
  activeGroups: number;
  conflictCount: number;
  peakDay: string;
  eventsByType: Record<string, number>;
  eventsByGroup: Record<string, number>;
  eventsByMonth: Record<string, number>;
}

function computeAnalytics(
  entries: CalendarEntry[],
  groups: Group[],
  conflictCount: number
): Analytics {
  const eventsByGroup: Record<string, number> = {};
  const eventsByMonth: Record<string, number> = {};
  const eventsByType: Record<string, number> = {};
  const dayCounts: Record<string, number> = {};

  groups.forEach((g) => {
    eventsByGroup[g.id] = 0;
  });

  entries.forEach((entry) => {
    const date = parseDate(entry.startDate);
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const dayName = WEEKDAYS_DE[date.getUTCDay()];

    eventsByMonth[month] = (eventsByMonth[month] || 0) + 1;
    eventsByType[entry.type] = (eventsByType[entry.type] || 0) + 1;
    entry.groups.forEach((groupId) => {
      eventsByGroup[groupId] = (eventsByGroup[groupId] || 0) + 1;
    });
    dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;
  });

  const peakDay = Object.entries(dayCounts).sort(([, a], [, b]) => b - a)[0]?.[0] ?? 'N/A';

  return {
    totalEvents: entries.length,
    activeGroups: groups.filter((g) => eventsByGroup[g.id] > 0).length,
    conflictCount,
    peakDay,
    eventsByType,
    eventsByGroup,
    eventsByMonth,
  };
}

function StatCard({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Bar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${Math.max(pct, 2)}%` }]} />
      </View>
      <Text style={styles.barValue}>{count}</Text>
    </View>
  );
}

export function DashboardScreen() {
  const calendar = useCalendar();

  // Refresh whenever the tab regains focus (data may change on other screens).
  useFocusEffect(
    useCallback(() => {
      calendar.refresh();
    }, [calendar.refresh])
  );

  const now = new Date();

  const upcoming = useMemo(
    () =>
      calendar.entries
        .filter((e) => parseDate(e.startDate) > now)
        .sort((a, b) => parseDate(a.startDate).getTime() - parseDate(b.startDate).getTime())
        .slice(0, 5),
    [calendar.entries]
  );

  const pastCount = useMemo(
    () => calendar.entries.filter((e) => parseDate(e.startDate) < now).length,
    [calendar.entries]
  );

  const analytics = useMemo(
    () => computeAnalytics(calendar.entries, calendar.groups, calendar.conflicts.length),
    [calendar.entries, calendar.groups, calendar.conflicts.length]
  );

  const topGroups = useMemo(
    () =>
      calendar.groups
        .filter((g) => analytics.eventsByGroup[g.id] > 0)
        .sort((a, b) => analytics.eventsByGroup[b.id] - analytics.eventsByGroup[a.id])
        .slice(0, 5),
    [calendar.groups, analytics.eventsByGroup]
  );

  const monthEntries = Object.entries(analytics.eventsByMonth).sort().slice(-6);
  const monthMax = Math.max(1, ...Object.values(analytics.eventsByMonth));
  const groupName = (id: UUID) => calendar.groups.find((g) => g.id === id)?.name;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Quick stats */}
      <View style={styles.statsGrid}>
        <StatCard value={analytics.totalEvents} label="Ereignisse" />
        <StatCard value={calendar.groups.length} label="Gruppen" />
        <StatCard value={analytics.conflictCount} label="Konfliktregeln" />
        <StatCard value={pastCount} label="Abgelaufen" />
      </View>

      {/* Upcoming events */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Bevorstehende Ereignisse</Text>
        {upcoming.length === 0 ? (
          <Text style={styles.empty}>Keine bevorstehenden Ereignisse</Text>
        ) : (
          upcoming.map((event) => (
            <View key={event.id} style={styles.eventRow}>
              <Text style={styles.eventDate}>
                {parseDate(event.startDate).toLocaleDateString('de-DE')}
              </Text>
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                {event.groups[0] && groupName(event.groups[0]) && (
                  <Text style={styles.eventMeta}>{groupName(event.groups[0])}</Text>
                )}
              </View>
            </View>
          ))
        )}
      </View>

      {/* Analytics: peak day */}
      <View style={styles.statsGrid}>
        <StatCard value={analytics.activeGroups} label="Aktive Gruppen" />
        <StatCard value={analytics.peakDay} label="Spitzentag" />
      </View>

      {/* Events by type */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ereignisse nach Typ</Text>
        {Object.keys(analytics.eventsByType).length === 0 ? (
          <Text style={styles.empty}>Noch keine Daten</Text>
        ) : (
          Object.entries(analytics.eventsByType).map(([type, count]) => (
            <Bar key={type} label={type} count={count} total={analytics.totalEvents} />
          ))
        )}
      </View>

      {/* Top groups */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Top Gruppen</Text>
        {topGroups.length === 0 ? (
          <Text style={styles.empty}>Keine Gruppen mit Ereignissen</Text>
        ) : (
          topGroups.map((group, index) => (
            <View key={group.id} style={styles.rankRow}>
              <Text style={styles.rank}>{index + 1}.</Text>
              <Text style={styles.rankName} numberOfLines={1}>
                {group.name}
              </Text>
              <Text style={styles.rankCount}>
                {analytics.eventsByGroup[group.id]} Ereignisse
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Monthly timeline */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Monatsansicht</Text>
        {monthEntries.length === 0 ? (
          <Text style={styles.empty}>Noch keine Daten</Text>
        ) : (
          monthEntries.map(([month, count]) => (
            <Bar key={month} label={month} count={count} total={monthMax} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 12 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 8,
    width: '48.5%',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  statValue: { fontSize: 24, fontWeight: 'bold', color: '#2196F3' },
  statLabel: { fontSize: 12, color: '#666', marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  cardTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 12, color: '#333' },
  empty: { fontSize: 14, color: '#999', fontStyle: 'italic' },
  eventRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  eventDate: { fontSize: 12, color: '#2196F3', width: 84, fontWeight: '600' },
  eventInfo: { flex: 1 },
  eventTitle: { fontSize: 14, fontWeight: '600', color: '#333' },
  eventMeta: { fontSize: 12, color: '#999' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { fontSize: 12, color: '#555', width: 76 },
  barTrack: {
    flex: 1,
    height: 12,
    backgroundColor: '#eee',
    borderRadius: 6,
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  barFill: { height: 12, backgroundColor: '#2196F3', borderRadius: 6 },
  barValue: { fontSize: 12, color: '#555', width: 28, textAlign: 'right' },
  rankRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  rank: { fontSize: 14, fontWeight: 'bold', color: '#2196F3', width: 24 },
  rankName: { flex: 1, fontSize: 14, color: '#333' },
  rankCount: { fontSize: 12, color: '#999' },
});
