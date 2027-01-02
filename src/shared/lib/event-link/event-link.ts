import { EventTypes, RouteName, type ServerEvent } from '../../types'

/** The page of an event, for a list that opens it. */
export const eventLink = ({ type, uuid }: Pick<ServerEvent<unknown>, 'type' | 'uuid'>) =>
  type === EventTypes.Sentry
    ? { name: RouteName.SentryExceptionDetail, params: { id: uuid } }
    // /mcp/:id belongs to the server: a page of its own address.
    : { name: type === EventTypes.Mcp ? RouteName.McpEvent : RouteName.EventPage, params: { type, id: uuid } }
