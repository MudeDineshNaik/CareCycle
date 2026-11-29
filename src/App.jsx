import { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar.jsx';
import ReminderBanner from './components/ReminderBanner.jsx';
import TaskFormModal from './components/TaskFormModal.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import MyRoutinePage from './pages/MyRoutinePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import {
  loadTasks,
  saveTasks,
  loadShampooSchedule,
  saveShampooSchedule,
  loadCompletionsByDate,
  saveCompletionsByDate,
  loadHistoryByDate,
  saveHistoryByDate,
  loadLastActiveDate,
  saveLastActiveDate,
  loadNotificationSettings,
  saveNotificationSettings,
  loadAppPreferences,
  saveAppPreferences,
  getDefaultShampooSchedule,
  getDefaultNotificationSettings,
  getDefaultAppPreferences,
  loadAuthSession,
  saveAuthSession,
  clearAuthSession,
} from './utils/storage.js';
import { INITIAL_TASKS } from './data/initialRoutine.js';
import {
  parseIsoDate,
  formatShortDate,
  toIsoDate,
} from './utils/shampooSchedule.js';
import { formatScheduleLabel } from './utils/taskHelpers.js';
import {
  isEntryCompleted,
  buildDailyHistoryRecord,
  archivePreviousDayIfChanged,
} from './utils/completionStats.js';
import {
  registerAccount,
  loginAccount,
  fetchCloudState,
  saveCloudState,
  fetchVapidPublicKey,
  subscribeDeviceForPush,
  urlBase64ToUint8Array,
} from './utils/apiClient.js';
import { useTaskTimers } from './hooks/useTaskTimers.js';
import { useReminders } from './hooks/useReminders.js';
import './App.css';

function buildShampooScheduleLabel(schedule) {
  const mode = schedule.mode || 'alternate';
  if (mode === 'daily') {
    return 'Every day';
  }
  if (mode === 'weekly') {
    return formatScheduleLabel('weekly', schedule.daysOfWeek || []);
  }
  const start = parseIsoDate(schedule.startDate);
  return `Every alternate day (from ${formatShortDate(start)})`;
}

// Root CareCycle application shell with offline-first persistence, cloud account sync,
// backup/recovery, smart scheduling, independent timers, history, and notifications.
function App({ initialDate }) {
  const [currentDate, setCurrentDate] = useState(
    () => initialDate || new Date()
  );
  const [selectedDate, setSelectedDate] = useState(
    () => initialDate || new Date()
  );
  const [activePage, setActivePage] = useState('dashboard');
  const [tasks, setTasks] = useState(() => loadTasks());
  const [shampooSchedule, setShampooSchedule] = useState(() =>
    loadShampooSchedule(initialDate || new Date())
  );
  const [completionsByDate, setCompletionsByDate] = useState(() =>
    loadCompletionsByDate()
  );
  const [notificationSettings, setNotificationSettings] = useState(() =>
    loadNotificationSettings()
  );
  const [appPreferences, setAppPreferences] = useState(() =>
    loadAppPreferences()
  );
  const [authSession, setAuthSession] = useState(() => loadAuthSession());
  const [syncStatus, setSyncStatus] = useState('offline');
  const [syncMessage, setSyncMessage] = useState('');
  const skipNextAutoSyncRef = useRef(false);

  const [historyByDate, setHistoryByDate] = useState(() => {
    const now = initialDate || new Date();
    const loadedTasks = loadTasks();
    const loadedSchedule = loadShampooSchedule(now);
    const loadedCompletions = loadCompletionsByDate();
    const loadedHistory = loadHistoryByDate();
    const lastActive = loadLastActiveDate(now);

    const rollover = archivePreviousDayIfChanged({
      lastActiveDateIso: lastActive,
      currentDate: now,
      tasks: loadedTasks,
      shampooSchedule: loadedSchedule,
      completionsByDate: loadedCompletions,
      historyByDate: loadedHistory,
    });

    if (rollover.changed) {
      saveHistoryByDate(rollover.nextHistoryByDate);
    }
    saveLastActiveDate(rollover.nextActiveDateIso);
    return rollover.nextHistoryByDate;
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const handleUpdateTaskDuration = (taskId, durationSeconds) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId
          ? { ...item, timerDurationSeconds: durationSeconds }
          : item
      )
    );
  };

  const timerControls = useTaskTimers(
    tasks,
    handleUpdateTaskDuration,
    appPreferences.timerSoundEnabled
  );
  const reminderControls = useReminders({
    tasks,
    shampooSchedule,
    completionsByDate,
    notificationSettings,
  });

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    saveShampooSchedule(shampooSchedule);
  }, [shampooSchedule]);

  useEffect(() => {
    saveCompletionsByDate(completionsByDate);
  }, [completionsByDate]);

  useEffect(() => {
    saveNotificationSettings(notificationSettings);
  }, [notificationSettings]);

  useEffect(() => {
    saveAppPreferences(appPreferences);
  }, [appPreferences]);

  useEffect(() => {
    saveHistoryByDate(historyByDate);
  }, [historyByDate]);

  useEffect(() => {
    const todayIso = toIsoDate(currentDate);
    const todaySnapshot = buildDailyHistoryRecord({
      dateIso: todayIso,
      tasks,
      shampooSchedule,
      completionsByDate,
      referenceNow: currentDate,
      isFinalizedDay: false,
    });
    setHistoryByDate((prev) => ({
      ...prev,
      [todayIso]: todaySnapshot,
    }));
  }, [currentDate, tasks, shampooSchedule, completionsByDate]);

  const applyRestoredData = useCallback((data) => {
    if (!data || !Array.isArray(data.tasks)) return false;
    const validTasks = data.tasks.every(
      (t) =>
        t &&
        typeof t === 'object' &&
        typeof t.id === 'string' &&
        typeof t.name === 'string' &&
        t.name.trim().length > 0
    );
    if (!validTasks) return false;
    skipNextAutoSyncRef.current = true;
    setTasks(data.tasks);
    if (data.shampooSchedule) setShampooSchedule(data.shampooSchedule);
    if (data.completionsByDate) setCompletionsByDate(data.completionsByDate);
    if (data.historyByDate) setHistoryByDate(data.historyByDate);
    if (data.appPreferences) setAppPreferences(data.appPreferences);
    if (data.notificationSettings) {
      setNotificationSettings(data.notificationSettings);
    }
    return true;
  }, []);

  const buildSyncPayload = useCallback(
    () => ({
      tasks,
      shampooSchedule,
      completionsByDate,
      historyByDate,
      appPreferences,
      notificationSettings,
    }),
    [
      tasks,
      shampooSchedule,
      completionsByDate,
      historyByDate,
      appPreferences,
      notificationSettings,
    ]
  );

  // Pull cloud data on initial load if signed in
  useEffect(() => {
    if (!authSession?.token) {
      setSyncStatus('offline');
      return;
    }

    let cancelled = false;
    setSyncStatus('syncing');
    fetchCloudState(authSession.token)
      .then((res) => {
        if (cancelled) return;
        if (res.hasServerData && res.data) {
          applyRestoredData(res.data);
          setSyncStatus('synced');
          setSyncMessage('Cloud data loaded');
        } else {
          setSyncStatus('synced');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) {
          clearAuthSession();
          setAuthSession(null);
          setSyncStatus('offline');
        } else {
          setSyncStatus('error');
          setSyncMessage('Offline — changes saved locally');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authSession?.token, applyRestoredData]);

  // Auto-sync changes to backend while signed in
  useEffect(() => {
    if (!authSession?.token) return undefined;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setSyncStatus('syncing');
      saveCloudState(authSession.token, buildSyncPayload())
        .then(() => {
          setSyncStatus('synced');
          setSyncMessage('Saved to cloud');
        })
        .catch(() => {
          setSyncStatus('error');
          setSyncMessage('Sync failed — saved locally');
        });
    }, 400);

    return () => window.clearTimeout(timerId);
  }, [
    authSession?.token,
    tasks,
    shampooSchedule,
    completionsByDate,
    historyByDate,
    appPreferences,
    notificationSettings,
    buildSyncPayload,
  ]);

  const handleRegisterAccount = async ({ email, password, name }) => {
    const res = await registerAccount({ email, password, name });
    const session = { token: res.token, user: res.user };
    saveAuthSession(session);
    // Migrate local data immediately to the new cloud account
    await saveCloudState(res.token, buildSyncPayload());
    setAuthSession(session);
    setSyncStatus('synced');
    setSyncMessage('Local data migrated to your new account');
  };

  const handleLoginAccount = async ({ email, password }) => {
    const res = await loginAccount({ email, password });
    const session = { token: res.token, user: res.user };
    saveAuthSession(session);
    const cloud = await fetchCloudState(res.token);
    if (cloud.hasServerData && cloud.data) {
      applyRestoredData(cloud.data);
      setSyncMessage('Restored your cloud account data');
    } else {
      await saveCloudState(res.token, buildSyncPayload());
      setSyncMessage('Migrated local data to your account');
    }
    setAuthSession(session);
    setSyncStatus('synced');
  };

  const handleLogoutAccount = () => {
    clearAuthSession();
    setAuthSession(null);
    setSyncStatus('offline');
    setSyncMessage('');
    // Isolate data on sign out so the next user on this browser never sees previous data
    setTasks(INITIAL_TASKS);
    setShampooSchedule(getDefaultShampooSchedule(currentDate));
    setCompletionsByDate({});
    setHistoryByDate({});
    setAppPreferences(getDefaultAppPreferences());
    setNotificationSettings(getDefaultNotificationSettings());
  };

  const handleManualSyncNow = async () => {
    if (!authSession?.token) return;
    setSyncStatus('syncing');
    try {
      await saveCloudState(authSession.token, buildSyncPayload());
      setSyncStatus('synced');
      setSyncMessage('Synced just now');
    } catch {
      setSyncStatus('error');
      setSyncMessage('Could not reach sync server');
    }
  };

  const handleEnableBackgroundPush = async () => {
    if (!authSession?.token) {
      return 'Sign in first to link background push to your account.';
    }
    if (
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return 'PushManager is not supported in this browser.';
    }
    try {
      const { publicKey } = await fetchVapidPublicKey();
      const registration = await navigator.serviceWorker.ready;
      const permission = await reminderControls.requestPermission();
      if (permission !== 'granted') {
        return 'Please allow browser notifications first.';
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await subscribeDeviceForPush(
        authSession.token,
        subscription.toJSON(),
        new Date().getTimezoneOffset()
      );
      return 'Background push enabled for this device!';
    } catch (err) {
      return err.message || 'Background push is not configured on the server yet.';
    }
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'CareCycle',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: buildSyncPayload(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `carecycle-backup-${toIsoDate(currentDate)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = async (parsedJson) => {
    const data = parsedJson?.data || parsedJson;
    const restored = applyRestoredData(data);
    if (!restored) return false;
    if (authSession?.token) {
      try {
        await saveCloudState(authSession.token, data);
        setSyncStatus('synced');
        setSyncMessage('Restored backup synced to cloud');
      } catch {
        setSyncStatus('error');
      }
    }
    return true;
  };

  const checkDateRollover = useCallback(() => {
    if (initialDate) return;
    const now = new Date();
    const nowIso = toIsoDate(now);
    const currentIso = toIsoDate(currentDate);

    if (nowIso !== currentIso) {
      setHistoryByDate((prevHistory) => {
        const rollover = archivePreviousDayIfChanged({
          lastActiveDateIso: currentIso,
          currentDate: now,
          tasks,
          shampooSchedule,
          completionsByDate,
          historyByDate: prevHistory,
        });
        return rollover.nextHistoryByDate;
      });
      saveLastActiveDate(nowIso);
      setCurrentDate(now);
      setSelectedDate(now);
    } else {
      setCurrentDate(now);
    }
  }, [initialDate, currentDate, tasks, shampooSchedule, completionsByDate]);

  useEffect(() => {
    if (initialDate) return undefined;

    const intervalId = window.setInterval(checkDateRollover, 30_000);
    const handleVisibility = () => {
      if (!document.hidden) {
        checkDateRollover();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [initialDate, checkDateRollover]);

  const handleUpdateShampooSchedule = (nextSchedule) => {
    setShampooSchedule(nextSchedule);

    const label = buildShampooScheduleLabel(nextSchedule);
    const mode = nextSchedule.mode || 'alternate';

    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== 'hair-shampoo') return task;
        return {
          ...task,
          recurrence: mode === 'alternate' ? 'custom' : mode,
          daysOfWeek:
            mode === 'weekly'
              ? nextSchedule.daysOfWeek || []
              : [0, 1, 2, 3, 4, 5, 6],
          scheduleLabel: label,
        };
      })
    );
  };

  const handleToggleComplete = (taskId, dateObj = currentDate) => {
    const iso = toIsoDate(dateObj);
    setCompletionsByDate((prev) => {
      const dayRecord = { ...(prev[iso] || {}) };
      const wasCompleted = isEntryCompleted(dayRecord[taskId]);

      if (wasCompleted) {
        delete dayRecord[taskId];
      } else {
        dayRecord[taskId] = {
          completed: true,
          completedAt: new Date().toISOString(),
        };
      }

      return {
        ...prev,
        [iso]: dayRecord,
      };
    });
  };

  const handleOpenAddModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingTask(null);
  };

  const handleSaveTask = (taskData) => {
    if (editingTask) {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === editingTask.id ? { ...item, ...taskData } : item
        )
      );

      if (editingTask.id === 'hair-shampoo') {
        const nextMode =
          taskData.recurrence === 'daily'
            ? 'daily'
            : taskData.recurrence === 'weekly'
              ? 'weekly'
              : 'alternate';
        setShampooSchedule((prev) => ({
          ...prev,
          mode: nextMode,
          daysOfWeek: Array.isArray(taskData.daysOfWeek)
            ? taskData.daysOfWeek
            : prev.daysOfWeek,
        }));
      }
    } else {
      const newTask = {
        ...taskData,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setTasks((prev) => [...prev, newTask]);
    }
    handleCloseModal();
  };

  const handleToggleEnabled = (taskId) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, enabled: !item.enabled } : item
      )
    );
  };

  const handleDeleteTask = (taskId) => {
    setTasks((prev) => prev.filter((item) => item.id !== taskId));
  };

  const handleApplyDefaultTimerToAll = (durationSeconds) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.hasTimer
          ? { ...item, timerDurationSeconds: durationSeconds }
          : item
      )
    );
    timerControls.applyDefaultDurationToAll(durationSeconds, tasks);
  };

  const handleResetRoutineToDefault = () => {
    setTasks(INITIAL_TASKS);
    setShampooSchedule(getDefaultShampooSchedule(currentDate));
  };

  const todayCompletions = completionsByDate[toIsoDate(currentDate)] || {};

  const renderPage = () => {
    switch (activePage) {
      case 'routine':
        return (
          <MyRoutinePage
            tasks={tasks}
            todayCompletions={todayCompletions}
            onOpenAddModal={handleOpenAddModal}
            onOpenEditModal={handleOpenEditModal}
            onToggleEnabled={handleToggleEnabled}
            onDeleteTask={handleDeleteTask}
          />
        );
      case 'history':
        return (
          <HistoryPage
            historyByDate={historyByDate}
            currentDate={currentDate}
            shampooSchedule={shampooSchedule}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            appPreferences={appPreferences}
            onUpdateAppPreferences={setAppPreferences}
            shampooSchedule={shampooSchedule}
            onUpdateShampooSchedule={handleUpdateShampooSchedule}
            onApplyDefaultTimerToAll={handleApplyDefaultTimerToAll}
            onResetRoutineToDefault={handleResetRoutineToDefault}
            notificationSettings={notificationSettings}
            onUpdateNotificationSettings={setNotificationSettings}
            permissionStatus={reminderControls.permissionStatus}
            onRequestPermission={reminderControls.requestPermission}
            onTriggerTestReminder={reminderControls.triggerTestReminder}
            authSession={authSession}
            syncStatus={syncStatus}
            syncMessage={syncMessage}
            onRegisterAccount={handleRegisterAccount}
            onLoginAccount={handleLoginAccount}
            onLogoutAccount={handleLogoutAccount}
            onManualSyncNow={handleManualSyncNow}
            onEnableBackgroundPush={handleEnableBackgroundPush}
            onExportBackup={handleExportBackup}
            onRestoreBackup={handleRestoreBackup}
          />
        );
      case 'dashboard':
      default:
        return (
          <DashboardPage
            tasks={tasks}
            currentDate={currentDate}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            shampooSchedule={shampooSchedule}
            onUpdateShampooSchedule={handleUpdateShampooSchedule}
            userName={appPreferences.userName}
            completionsByDate={completionsByDate}
            onToggleComplete={handleToggleComplete}
            onEditTask={handleOpenEditModal}
            timerControls={timerControls}
            snoozesByTask={reminderControls.snoozesByTask}
            defaultSnoozeMinutes={notificationSettings.defaultSnoozeMinutes}
            onSnoozeTask={reminderControls.snoozeTask}
            onClearSnooze={reminderControls.clearSnooze}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <Navbar activePage={activePage} onNavigate={setActivePage} />
      <main className="app-main">
        <ReminderBanner
          permissionStatus={reminderControls.permissionStatus}
          notificationSettings={notificationSettings}
          onRequestPermission={reminderControls.requestPermission}
          onDismissPermissionPrompt={() =>
            setNotificationSettings((prev) => ({
              ...prev,
              permissionDismissed: true,
            }))
          }
          activeReminders={reminderControls.activeReminders}
          defaultSnoozeMinutes={notificationSettings.defaultSnoozeMinutes}
          onCompleteTask={(id) => handleToggleComplete(id, currentDate)}
          onSnoozeReminder={reminderControls.snoozeTask}
          onDismissReminder={reminderControls.dismissReminder}
          tasks={tasks}
        />
        {renderPage()}
      </main>
      <TaskFormModal
        isOpen={modalOpen}
        initialTask={editingTask}
        defaultTimerSeconds={appPreferences.defaultTimerSeconds}
        onClose={handleCloseModal}
        onSave={handleSaveTask}
      />
    </div>
  );
}

export default App;
