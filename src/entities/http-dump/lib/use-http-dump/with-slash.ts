// Servers before 2.24 stored the path of a dump without its leading «/».
export const withSlash = (uri: string) => (uri.startsWith('/') ? uri : `/${uri}`)
