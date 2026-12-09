import { useEffect, useState } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    clearDiagnosticLogs,
    getDiagnosticLogs,
} from '../lib/diagnostics';

import type { DiagnosticEntry } from '../lib/diagnostics';

type DiagnosticsModalProps = {
  visible: boolean;
  onClose: () => void;
};

function formatDetails(details: unknown): string {
  try {
    return JSON.stringify(details, null, 2) ?? String(details);
  } catch {
    return String(details);
  }
}

export default function DiagnosticsModal({
  visible,
  onClose,
}: DiagnosticsModalProps) {
  const [logs, setLogs] = useState<DiagnosticEntry[]>([]);

  useEffect(() => {
    if (visible) {
      setLogs(getDiagnosticLogs());
    }
  }, [visible]);

  const refreshLogs = () => {
    setLogs(getDiagnosticLogs());
  };

  const handleClear = () => {
    clearDiagnosticLogs();
    setLogs([]);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Диагностика DriveGo</Text>
              <Text style={styles.subtitle}>
                Записей: {logs.length}
              </Text>
            </View>

            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.actionButton} onPress={refreshLogs}>
              <Text style={styles.actionText}>Обновить</Text>
            </Pressable>

            <Pressable
              style={styles.clearButton}
              onPress={handleClear}
            >
              <Text style={styles.clearText}>Очистить логи</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
          >
            {logs.length === 0 ? (
              <Text style={styles.emptyText}>
                Пока нет диагностических записей.
                Нажми «Обновить» после выполнения проверок.
              </Text>
            ) : (
              [...logs].reverse().map((log, index) => (
                <View
                  key={`${log.time}-${log.area}-${index}`}
                  style={styles.logCard}
                >
                  <View style={styles.logHeader}>
                    <Text style={styles.area}>
                      {log.area}
                    </Text>

                    <Text
                      style={[
                        styles.level,
                        log.level === 'ERROR' && styles.error,
                        log.level === 'SUCCESS' && styles.success,
                        log.level === 'WARNING' && styles.warning,
                      ]}
                    >
                      {log.level}
                    </Text>
                  </View>

                  <Text style={styles.message}>
                    {log.message}
                  </Text>

                  <Text style={styles.time}>
                    {log.time}
                  </Text>

                  {log.details !== undefined && (
                    <Text style={styles.details}>
                      {formatDetails(log.details)}
                    </Text>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '88%',
    backgroundColor: '#F7F8F7',
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 25,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    color: '#171A17',
  },
  subtitle: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 4,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 17,
    color: '#555',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    marginBottom: 14,
  },
  actionButton: {
    backgroundColor: '#D9F36C',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  actionText: {
    color: '#20251A',
    fontWeight: '800',
  },
  clearButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  clearText: {
    color: '#A33B32',
    fontWeight: '700',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20,
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 14,
    marginBottom: 10,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  area: {
    fontSize: 11,
    fontWeight: '900',
    color: '#555D50',
  },
  level: {
    fontSize: 10,
    fontWeight: '900',
    color: '#777',
  },
  success: {
    color: '#43864B',
  },
  warning: {
    color: '#C18A22',
  },
  error: {
    color: '#C04438',
  },
  message: {
    fontSize: 13,
    fontWeight: '700',
    color: '#171A17',
  },
  time: {
    fontSize: 10,
    color: '#999',
    marginTop: 6,
  },
  details: {
    fontSize: 10,
    color: '#666',
    marginTop: 9,
    fontFamily: 'monospace',
  },
  emptyText: {
    color: '#858B82',
    textAlign: 'center',
    marginTop: 40,
    lineHeight: 21,
  },
});