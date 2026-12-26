import React from 'react';
import { BackHandler, Text } from 'react-native';
// @ts-ignore: no types
import renderer, { act } from 'react-test-renderer';
import { KkiapayProvider, useKkiapay } from '../kkiapay';
import { toBase64 } from '../base64';

jest.mock('react-native-webview', () => 'WebView');
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}));

let api: ReturnType<typeof useKkiapay>;
let mounts = 0;
let unmounts = 0;
let tree: any;

const Shop = () => {
  api = useKkiapay();
  React.useEffect(() => {
    mounts++;
    return () => {
      unmounts++;
    };
  }, []);
  return <Text>shop</Text>;
};

const open = () => {
  act(() => {
    api.openKkiapayWidget({ amount: 100, reason: 'Été', key: 'k' });
    jest.runAllTimers();
  });
};
const webview = () => tree.root.findAllByType('WebView')[0];
const send = (data: any) =>
  act(() =>
    webview().props.onMessage({
      nativeEvent: {
        data: typeof data === 'string' ? data : JSON.stringify(data),
      },
    })
  );

beforeEach(() => {
  jest.useFakeTimers();
  mounts = unmounts = 0;
  act(() => {
    tree = renderer.create(
      <KkiapayProvider>
        <Shop />
      </KkiapayProvider>
    );
  });
});
afterEach(() => act(() => tree.unmount()));

test('the app stays mounted while the widget is open', () => {
  open();
  expect(webview()).toBeDefined();
  expect([mounts, unmounts]).toEqual([1, 0]);
  send({ name: 'CLOSE_WIDGET' });
  expect(webview()).toBeUndefined();
  expect([mounts, unmounts]).toEqual([1, 0]);
});

test('success is delivered and nothing is logged', () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  const cb = jest.fn();
  api.addSuccessListener(cb);
  open();
  send({ name: 'PAYMENT_SUCCESS', data: { transactionId: 'T1' } });
  expect(cb).toHaveBeenCalledWith({ transactionId: 'T1' });
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});

test('foreign messages are ignored', () => {
  open();
  expect(() => {
    send('not json');
    send('null');
    send({ other: 1 });
  }).not.toThrow();
});

test('the Android back button closes the widget and notifies the app', () => {
  let press: any;
  const remove = jest.fn();
  const spy = jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation((_, h) => {
      press = h;
      return { remove };
    });
  const closed = jest.fn();
  api.addKkiapayCloseListener(closed);
  open();
  act(() => {
    expect(press()).toBe(true);
  });
  expect(closed).toHaveBeenCalledTimes(1);
  expect(webview()).toBeUndefined();
  expect(remove).toHaveBeenCalled();
  spy.mockRestore();
});

test('base64 matches the reference encoder', () => {
  for (const t of [
    '',
    'a',
    'ab',
    'abc',
    'Été à Cotonou — 100 F €',
    '😀 %41+/',
  ]) {
    expect(toBase64(t)).toBe(Buffer.from(t, 'utf-8').toString('base64'));
  }
});
