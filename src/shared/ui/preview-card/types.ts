export enum DownloadType {
  File = 'file',
  Image = 'image'
}

export type CardMenuItem = {
  id: string
  label: string
  icon: string
  danger?: boolean
  disabled?: boolean
}
