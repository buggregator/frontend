import { normalizeEvent } from "@/shared/lib/normalize-event";
import {type ServerEvent, type NormalizedEvent, type Attachment, EventTypes} from "@/shared/types";
import type {HttpDump, HttpDumpServer} from "../../types";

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

  const code = event.payload.response?.status_code ?? mock?.status;
  if (code) {
    const color = code >= 500 ? 'red' : code >= 400 ? 'orange' : code >= 300 ? 'blue' : 'green';
    normalizedEvent.labels.push({text: String(code), color});
  }

  if (event.payload.duration_ms != null) {
    normalizedEvent.labels.push(`${event.payload.duration_ms} ms`);
  }

  return normalizedEvent;
}
