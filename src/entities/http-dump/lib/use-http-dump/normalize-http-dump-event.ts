import { normalizeEvent } from "@/shared/lib/normalize-event";
import {type ServerEvent, type NormalizedEvent, type Attachment, EventTypes} from "@/shared/types";
import type {HttpDump, HttpDumpServer} from "../../types";
import { answerStatus } from "./answer-status";
import { answerOf } from "./use-http-dump-event";

const COLORS = { err: 'red', warn: 'orange', info: 'blue', ok: 'green' } as const;

export const normalizeHttpDumpEvent = (event: ServerEvent<HttpDumpServer>): NormalizedEvent<HttpDump> => {
  const isProxy = !!event.payload.proxy;
  const { mock } = event.payload;

  const normalizedEvent: NormalizedEvent<HttpDump> = {
    ...normalizeEvent(event, {
      type: EventTypes.HttpDump,
      labels: [EventTypes.HttpDump],
    }),
    payload: {
      ...event.payload,
      request: {
        ...event.payload.request,
        files: (event?.payload?.request?.files || []).map(file => ({
          uuid: file.uuid,
          name: file.name,
          size: file.size,
          mime: file.mime,
          path: file.uri || '',
        } as Attachment))
      },
    }
  };

  if (isProxy) {
    normalizedEvent.labels.push('proxy');
  } else if (mock) {
    normalizedEvent.labels.push('mock');
  }

  const answer = answerOf(event.payload);
  if (answer?.status_code) {
    const { text, tone } = answerStatus(answer);
    normalizedEvent.labels.push({text, color: COLORS[tone]});
  }

  if (event.payload.duration_ms != null) {
    normalizedEvent.labels.push(`${event.payload.duration_ms} ms`);
  }

  return normalizedEvent;
}
