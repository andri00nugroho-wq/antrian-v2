"use client";

import { useEffect, useRef, useState } from "react";
import { getAccessToken } from "./api";
import type { QueueMessage } from "./types";

export type SocketStatus = "connecting" | "connected" | "reconnecting" | "offline";

interface SocketOptions<T> {
  token?: string | null;
  getToken?: () => Promise<string | null>;
  pollInterval?: number;
  fallback?: () => void | Promise<void>;
  onMessage?: (message: QueueMessage<T>) => void;
}

export function getWebSocketUrl(channel: string, token?: string | null): string {
  const configuredWs = (process.env.NEXT_PUBLIC_WS_URL ?? "").trim();
  const configuredApi = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  const configuredOrigin = configuredWs || configuredApi;
  const origin = configuredOrigin
    ? new URL(configuredOrigin, window.location.origin).toString().replace(/\/+$/, "")
    : window.location.origin;
  const url = new URL(`${origin}/ws/${encodeURIComponent(channel)}`);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const authToken = token === undefined ? (channel.startsWith("counter.") ? getAccessToken() : null) : token;
  if (authToken) url.searchParams.set("token", authToken);
  return url.toString();
}

export function useQueueSocket<T = unknown>(
  channel: string | null,
  onMessage: (message: QueueMessage<T>) => void,
  options: SocketOptions<T> = {},
): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>(channel ? "connecting" : "offline");
  const callbackRef = useRef(onMessage);
  const fallbackRef = useRef(options.fallback);
  const tokenProviderRef = useRef(options.getToken);

  useEffect(() => {
    callbackRef.current = onMessage;
    fallbackRef.current = options.fallback;
    tokenProviderRef.current = options.getToken;
  }, [onMessage, options.fallback, options.getToken]);

  useEffect(() => {
    if (!channel) {
      setStatus("offline");
      return;
    }

    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let initialConnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let attempts = 0;
    let connected = false;
    let lastPong = 0;

    const poll = async () => {
      if (disposed || !fallbackRef.current) return;
      try {
        await fallbackRef.current();
      } catch {
        // The page displays its own polling error and retries on the next interval.
      }
    };

    const clearHeartbeat = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer) return;
      connected = false;
      setStatus("reconnecting");
      void poll();
      const delay = Math.min(30000, 1000 * 2 ** attempts) + Math.floor(Math.random() * 600);
      attempts += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = async () => {
      if (disposed) return;
      clearHeartbeat();
      setStatus(attempts > 0 ? "reconnecting" : "connecting");
      let authToken = options.token;
      if (tokenProviderRef.current) {
        try {
          authToken = await tokenProviderRef.current();
        } catch {
          scheduleReconnect();
          return;
        }
      }
      if (disposed) return;
      try {
        socket = new WebSocket(getWebSocketUrl(channel, authToken));
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (disposed) return;
        connected = true;
        attempts = 0;
        lastPong = Date.now();
        setStatus("connected");
        heartbeatTimer = setInterval(() => {
          if (!socket || socket.readyState !== WebSocket.OPEN) return;
          if (Date.now() - lastPong > 45000) {
            socket.close();
            return;
          }
          socket.send("ping");
        }, 15000);
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        try {
          const message = JSON.parse(String(event.data)) as QueueMessage<T>;
          if (message.event === "pong" || message.event === "connected") lastPong = Date.now();
          callbackRef.current(message);
        } catch {
          // Ignore malformed messages; the next valid event or polling cycle recovers state.
        }
      };

      socket.onerror = () => {
        socket?.close();
      };

      socket.onclose = () => {
        clearHeartbeat();
        socket = null;
        scheduleReconnect();
      };
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && !connected) void poll();
    };

    initialConnectTimer = setTimeout(() => {
      initialConnectTimer = null;
      void connect();
    }, 0);
    pollTimer = setInterval(() => void poll(), Math.max(options.pollInterval ?? 10000, 3000));
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      connected = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (initialConnectTimer) clearTimeout(initialConnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      clearHeartbeat();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
    };
  }, [channel, options.token, options.pollInterval]);

  return status;
}
