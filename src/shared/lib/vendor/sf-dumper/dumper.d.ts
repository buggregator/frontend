// The returned render function gives back dispose(): call it when the dump leaves the page.
export declare function SfdumpWrap (doc: Window['document'], drawIcon?: (name: string, size: number) => string | undefined): (id: string) => () => void
