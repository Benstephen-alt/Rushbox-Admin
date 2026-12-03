"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Room } from "livekit-client";

export default function SupportConversation({
  record,
  csrf,
  userId,
}: {
  record: Record<string, any>;
  csrf: string;
  userId: string;
}) {
  const cache = useQueryClient();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const retryId = useRef("");
  const alive = useRef(true);
  const query = useQuery({
    queryKey: ["support-thread", record.id],
    queryFn: async () => {
      const response = await fetch(`/api/backend/support/thread/${record.id}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return result;
    },
    refetchInterval: 5000,
    retry: false,
  });
  async function request(path: string, body: Record<string, any>) {
    const response = await fetch(`/api/backend/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
  }
  async function end() {
    const active = room.current;
    room.current = null;
    await active?.disconnect();
    audio.current?.replaceChildren();
    setStatus("");
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      room.current?.disconnect();
    };
  }, []);
  useEffect(() => {
    if (query.error || (query.data && !query.data.canReply)) end();
  }, [query.data?.canReply, query.error]);
  return (
    <section className="support-conversation">
      <h3>Support conversation</h3>
      {query.error && <p className="form-note">{query.error.message}</p>}
      {(query.data?.ticket?.assignee || record.assignee) !== userId && (
        <button
          className="secondary"
          onClick={async () => {
            try {
              await request("support/update", {
                id: record.id,
                assignee: userId,
                priority: record.priority || "NORMAL",
              });
              await cache.invalidateQueries();
            } catch (error) {
              setError((error as Error).message);
            }
          }}
        >
          Assign this ticket to me
        </button>
      )}
      {query.data && !query.error && (
        <>
          <div className="support-thread">
            <p>
              <strong>Original request</strong>
              <br />
              {record.message}
            </p>
            {query.data.messages.map((message: any) => (
              <article
                className={message.senderId === userId ? "own-message" : ""}
                key={message.id}
              >
                <strong>
                  {message.senderRole === "SUPPORT" ? "Support" : "Customer / partner"}
                </strong>
                <p>{message.body}</p>
                <small>{new Date(message.createdAt).toLocaleString()}</small>
              </article>
            ))}
          </div>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              const form = event.currentTarget;
              try {
                retryId.current ||= crypto.randomUUID();
                await request("support/message", {
                  ticketId: record.id,
                  body: new FormData(form).get("body"),
                  requestId: retryId.current,
                });
                retryId.current = "";
                form.reset();
                await cache.invalidateQueries({
                  queryKey: ["support-thread", record.id],
                });
              } catch (error) {
                setError((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Message
              <textarea
                name="body"
                required
                maxLength={1000}
                disabled={!query.data.canReply}
              />
            </label>
            <button className="primary" disabled={busy || !query.data.canReply}>
              {busy ? "Sending…" : "Send reply"}
            </button>
          </form>
          <div className="support-call-controls">
            <button
              className="secondary"
              disabled={
                !query.data.canReply || !query.data.callsConfigured || Boolean(status)
              }
              onClick={async () => {
                setError("");
                setStatus("Connecting call…");
                try {
                  if (!window.isSecureContext)
                    throw new Error(
                      "Voice calls require HTTPS or this computer's loopback address.",
                    );
                  const credentials = await request("support/call-token", {
                    ticketId: record.id,
                    answering: Boolean(record.incomingCall),
                  });
                  const LiveKit = await import("livekit-client");
                  if (!alive.current) return;
                  const active = new LiveKit.Room({ singlePeerConnection: false });
                  room.current = active;
                  active.on(LiveKit.RoomEvent.TrackSubscribed, (track) => {
                    if (track.kind === "audio") audio.current?.append(track.attach());
                  });
                  active.on(LiveKit.RoomEvent.ParticipantConnected, () =>
                    setStatus("Call connected"),
                  );
                  active.on(LiveKit.RoomEvent.ParticipantDisconnected, () => {
                    if (room.current === active) end();
                  });
                  active.on(LiveKit.RoomEvent.Disconnected, () => {
                    if (room.current === active) {
                      room.current = null;
                      setStatus("");
                    }
                  });
                  await active.startAudio();
                  await active.connect(credentials.url, credentials.token);
                  if (!alive.current) {
                    await active.disconnect();
                    return;
                  }
                  await active.localParticipant.setMicrophoneEnabled(true);
                  if (!alive.current) {
                    await active.disconnect();
                    return;
                  }
                  setStatus(
                    active.remoteParticipants.size
                      ? "Call connected"
                      : "Waiting for customer / partner…",
                  );
                } catch (error) {
                  await end();
                  setError((error as Error).message);
                }
              }}
            >
              {record.incomingCall ? "Answer support call" : "Call customer / partner"}
            </button>
            {status && (
              <>
                <span role="status">{status}</span>
                <button className="secondary" onClick={end}>
                  End call
                </button>
              </>
            )}
            {!query.data.callsConfigured && (
              <p className="form-note">LiveKit is not configured on this backend.</p>
            )}
          </div>
          <div ref={audio} />
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
