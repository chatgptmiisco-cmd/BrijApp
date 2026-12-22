import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ACTIVE_PING_MS } from './heartbeat-logic';
import { heartbeat } from './heartbeat-runtime';

/**
 * Mounted once. Sends the basic app heartbeat automatically (no setting): random app id, app version, phone type, active or background.
 * It carries no account, name, phone number, location or content. It renders nothing.
 */
export function HeartbeatBridge() {
  useEffect(() => {
    heartbeat.enable();
    void heartbeat.beat(AppState.currentState === 'active' ? 'active' : 'background');
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void heartbeat.beat('active');
      else if (state === 'background') void heartbeat.beat('background');
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void heartbeat.beat('active');
    }, ACTIVE_PING_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
      heartbeat.pause();
    };
  }, []);

  return null;
}
