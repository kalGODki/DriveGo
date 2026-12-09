import type { Session, User } from '@supabase/supabase-js';
import {
    createContext,
    ReactNode,
    useContext,
    useEffect,
    useState,
} from 'react';
import { Linking } from 'react-native';
import { logDiagnostic } from '../lib/diagnostics';
import { supabase } from '../lib/supabase';

type AuthContextType = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

useEffect(() => {
  let isActive = true;
  let authInitialized = false;

  const processedCodes = new Set<string>();
  const pendingUrls: string[] = [];

  // Обрабатываем ссылку подтверждения из письма
  const processAuthUrl = async (incomingUrl: string) => {
    let parsedUrl: URL;

    try {
      parsedUrl = new URL(incomingUrl);
    } catch {
      return;
    }

    // Нас интересуют только ссылки возврата DriveGo
    const isCallbackPath =
  (parsedUrl.hostname === 'auth' &&
    parsedUrl.pathname === '/callback') ||
  (parsedUrl.hostname === '' &&
    parsedUrl.pathname === '/auth/callback');

if (
  parsedUrl.protocol !== 'drivego:' ||
  !isCallbackPath
) {
  return;
}

    const callbackError =
      parsedUrl.searchParams.get('error_description') ||
      parsedUrl.searchParams.get('error');

    if (callbackError) {
      logDiagnostic(
        'AUTH',
        'ERROR',
        'Supabase вернул ошибку подтверждения',
        { message: callbackError }
      );
      return;
    }

    const code = parsedUrl.searchParams.get('code');

    if (!code) {
      logDiagnostic(
        'AUTH',
        'WARNING',
        'Ссылка подтверждения не содержит кода авторизации'
      );
      return;
    }

    // Не обрабатываем один и тот же код повторно
    if (processedCodes.has(code)) return;
    processedCodes.add(code);

    logDiagnostic(
      'AUTH',
      'INFO',
      'Получена ссылка подтверждения. Выполняем вход'
    );

    try {
      const { data, error } =
        await supabase.auth.exchangeCodeForSession(code);

      if (!isActive) return;

      if (error) {
        logDiagnostic(
          'AUTH',
          'ERROR',
          'Не удалось обменять код на сессию',
          { message: error.message }
        );
        return;
      }

      setSession(data.session);
      setLoading(false);

      logDiagnostic(
        'AUTH',
        'SUCCESS',
        'Почта подтверждена, пользователь авторизован',
        { hasUser: Boolean(data.session?.user) }
      );
    } catch (error) {
      if (!isActive) return;

      logDiagnostic(
        'AUTH',
        'ERROR',
        'Ошибка обработки ссылки подтверждения',
        {
          message: error instanceof Error
            ? error.message
            : 'Неизвестная ошибка',
        }
      );
    }
  };

  // Принимаем ссылки, которые открывают уже запущенное приложение
  const linkingSubscription = Linking.addEventListener(
    'url',
    ({ url }) => {
      if (!authInitialized) {
        pendingUrls.push(url);
      } else {
        void processAuthUrl(url);
      }
    }
  );

  // Подписываемся на изменения авторизации
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    if (!isActive) return;

    setSession(session);

    logDiagnostic(
      'AUTH',
      event === 'SIGNED_IN' ? 'SUCCESS' : 'INFO',
      `Событие авторизации: ${event}`,
      { hasUser: Boolean(session?.user) }
    );
  });

  // Восстанавливаем сессию и проверяем ссылку,
  // которая могла открыть приложение с нуля
  const initializeAuth = async () => {
    logDiagnostic(
      'AUTH',
      'INFO',
      'Проверяем сохранённую сессию'
    );

    try {
      const { data, error } = await supabase.auth.getSession();

      if (!isActive) return;

      if (error) {
        logDiagnostic(
          'AUTH',
          'ERROR',
          'Не удалось восстановить сессию',
          { message: error.message }
        );
      } else {
        logDiagnostic(
          'AUTH',
          'SUCCESS',
          data.session
            ? 'Сохранённая сессия восстановлена'
            : 'Активная сессия не найдена',
          { hasUser: Boolean(data.session?.user) }
        );
      }

      setSession(data.session);
      setLoading(false);
    } catch (error) {
      if (!isActive) return;

      logDiagnostic(
        'AUTH',
        'ERROR',
        'Ошибка при проверке сессии',
        {
          message: error instanceof Error
            ? error.message
            : 'Неизвестная ошибка',
        }
      );

      setSession(null);
      setLoading(false);
    }

    if (!isActive) return;

    authInitialized = true;

    try {
      const initialUrl = await Linking.getInitialURL();

      if (initialUrl) {
        pendingUrls.push(initialUrl);
      }
    } catch (error) {
      logDiagnostic(
        'AUTH',
        'WARNING',
        'Не удалось получить начальную ссылку',
        {
          message: error instanceof Error
            ? error.message
            : 'Неизвестная ошибка',
        }
      );
    }

    // Обрабатываем ссылки, полученные во время запуска
    const urlsToProcess = pendingUrls.splice(0);

    for (const url of urlsToProcess) {
      if (!isActive) break;
      await processAuthUrl(url);
    }
  };

  void initializeAuth();

  return () => {
    isActive = false;
    linkingSubscription.remove();
    subscription.unsubscribe();
  };
}, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth должен использоваться внутри AuthProvider');
  }

  return context;
}