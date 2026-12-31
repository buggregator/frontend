import type { ServerEvent } from '@/shared/types';
import type { HttpDumpServer } from '../types';
import httpDumpProxy4xxMock from './http-dump-proxy-4xx.json';
import httpDumpProxyBinaryMock from './http-dump-proxy-binary.json';
import httpDumpProxyCutJson from './http-dump-proxy-cut.json';
import httpDumpProxyErrorMock from './http-dump-proxy-error.json';
import httpDumpProxyHtmlMock from './http-dump-proxy-html.json';
import httpDumpProxyJsonMock from './http-dump-proxy-json.json';
import httpDumpProxyXmlMock from './http-dump-proxy-xml.json';
import httpDumpPdfMock from './http-dump-with-pdf.json';
import httpDumpMock from './http-dump.json';

// JSON gives `cut.by` as any string.
const httpDumpProxyCutMock = httpDumpProxyCutJson as ServerEvent<HttpDumpServer>;

export {
  httpDumpMock,
  httpDumpPdfMock,
  httpDumpProxyJsonMock,
  httpDumpProxyHtmlMock,
  httpDumpProxyCutMock,
  httpDumpProxyErrorMock,
  httpDumpProxyXmlMock,
  httpDumpProxyBinaryMock,
  httpDumpProxy4xxMock,
}
