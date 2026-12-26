import {
  BackHandler,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import WebView from 'react-native-webview';
import { toBase64 } from './base64';
import { launchWave } from './linking';
import { WAVE_LINK } from './typings';
import { SafeAreaView } from 'react-native-safe-area-context';
import React from 'react';

import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type DefaultEventListener,
  type IData,
  type ILibrary,
  ListenerEventName,
  type VoidFunction,
} from './typings';

const KkiapayContext = createContext<
  ILibrary & { addEventListener: (cb: DefaultEventListener) => void }
>({
  openKkiapayWidget: () => {},
  closeKkiapayWidget: () => {},
  addSuccessListener: () => {},
  addWidgetInitListener: () => {},
  addKkiapayCloseListener: () => {},
  addWidgetDestroyedListener: () => {},
  addPaymentInitListener: () => {},
  addPaymentAbortedListener: () => {},
  addFeedbackListener: () => {},
  addPendingListener: () => {},
  addFailedListener: () => {},
  addPaymentEndListener: () => {},
  removeKkiapayListener: () => {},
  addKkiapayListener: () => {},
  onNetworkStateChanged: () => {},
  addEventListener: () => {},
});

export const useKkiapay = () => useContext(KkiapayContext);

const WIDGET_URI = 'https://widget-v3.kkiapay.me?';

export function KkiapayProvider({ children }: PropsWithChildren<any>) {
  const [widgetOpened, isWidgetOpened] = useState(false);
  const [uri, setUri] = useState(WIDGET_URI);
  const callbacks = useRef<Record<string, any>>({}).current;
  const defaultEvent = useRef<DefaultEventListener>(() => {});

  function registerCallback<T>(name: ListenerEventName, cb: T) {
    callbacks[name] = cb;
  }

  const openKkiapayWidget = (config: IData) => {
    if (config.verbose) {
      console.info('config', config);
    }

    const finalUri = WIDGET_URI + toBase64(JSON.stringify(config));
    if (config.verbose) {
      console.info('WIDGET_URI', finalUri);
    }
    setUri(finalUri);
    setTimeout(() => {
      isWidgetOpened(true);
    }, 0);
  };

  const closeKkiapayWidget = () => {
    isWidgetOpened(false);
  };

  const addKkiapayCloseListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.CLOSE_WIDGET, cb);
  };

  const onNetworkStateChanged = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.NETWORK_STATE_CHANGED, cb);
  };

  const addSuccessListener = (cb: (data?: any) => void) => {
    registerCallback(ListenerEventName.PAYMENT_SUCCESS, cb);
  };

  const addWidgetInitListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.INIT_WIDGET, cb);
  };

  const addWidgetDestroyedListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.DESTROY_WIDGET, cb);
  };

  const addPaymentInitListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.PAYMENT_INIT, cb);
  };

  const addPaymentAbortedListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.PAYMENT_ABORTED, cb);
  };

  const addFeedbackListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.ON_USER_FEEDBACK, cb);
  };

  const addPendingListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.PENDING_PAYMENT, cb);
  };

  const addFailedListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.PAYMENT_FAILED, cb);
  };

  const addPaymentEndListener = (cb: VoidFunction) => {
    registerCallback(ListenerEventName.PAYMENT_END, cb);
  };

  const removeKkiapayListener = (event: 'success' | 'failed') => {
    if (event === 'success')
      registerCallback(ListenerEventName.PAYMENT_SUCCESS, () => {});
    if (event === 'failed')
      registerCallback(ListenerEventName.PAYMENT_FAILED, () => {});
  };

  const addKkiapayListener = (
    event: 'success' | 'failed',
    cb: (data?: any) => void
  ) => {
    if (event === 'success')
      registerCallback(ListenerEventName.PAYMENT_SUCCESS, cb);
    if (event === 'failed')
      registerCallback(ListenerEventName.PAYMENT_FAILED, cb);
  };

  const addEventListener = (cb: DefaultEventListener) => {
    defaultEvent.current = cb;
  };

  const emit = (event: string, data?: any) => {
    defaultEvent.current({ name: event, data });
    if (typeof callbacks[event] === 'function') callbacks[event](data);
    if (event === ListenerEventName.CLOSE_WIDGET) closeKkiapayWidget();
  };

  const handleMessage = (message: any) => {
    let response: any;
    try {
      response = JSON.parse(message?.nativeEvent?.data);
    } catch {
      return; // not a message of the widget
    }
    if (!response || typeof response.name !== 'string') return;

    if (response.name === WAVE_LINK && response.data) {
      launchWave(response.data);
      return;
    }
    emit(response.name, response.data);
  };

  // Android back button: close the widget, not the screen of the app behind it.
  const emitRef = useRef(emit);
  emitRef.current = emit;
  useEffect(() => {
    if (!widgetOpened) return undefined;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        emitRef.current(ListenerEventName.CLOSE_WIDGET);
        return true;
      }
    );
    return () => subscription.remove();
  }, [widgetOpened]);

  return (
    <KkiapayContext.Provider
      value={{
        openKkiapayWidget,
        closeKkiapayWidget,
        addKkiapayCloseListener,
        onNetworkStateChanged,
        addSuccessListener,
        addWidgetInitListener,
        addWidgetDestroyedListener,
        addPaymentInitListener,
        addPaymentAbortedListener,
        addFeedbackListener,
        addPendingListener,
        addFailedListener,
        addPaymentEndListener,
        addKkiapayListener,
        removeKkiapayListener,
        addEventListener,
      }}
    >
      {/* The app stays mounted under the widget: its state and listeners are kept. */}
      {children}
      {widgetOpened && (
        <SafeAreaView style={styles.container}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardAvoidingContainer}
            keyboardVerticalOffset={StatusBar.currentHeight || 0}
          >
            <WebView
              style={styles.webview}
              source={{ uri }}
              onMessage={handleMessage}
              allowsInlineMediaPlayback
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              originWhitelist={['*']}
              mixedContentMode="compatibility"
              androidHardwareAccelerationDisabled={false}
              androidLayerType="hardware"
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      )}
    </KkiapayContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
    zIndex: 9999,
    elevation: 9999,
  },
  keyboardAvoidingContainer: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});
