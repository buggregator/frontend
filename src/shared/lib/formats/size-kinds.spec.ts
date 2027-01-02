import { describe, expect, it } from 'vitest'
import { formatFileSize } from './format-file-size'
import { megabytes, shortSize, sizeUpTo, wholeSize } from './size-kinds'

describe('kinds of a size', () => {
  it.each([
    // bytes, most pages, up to KB, up to MB, whole, profiles
    [512, '512 B', '512 B', '512 B', '512 bytes', '512 B'],
    [65_536, '64.0 KB', '64.0 KB', '64.0 KB', '64 KB', '64 KB'],
    [1_048_575, '1.0 MB', '1024.0 KB', '1024.0 KB', '1024 KB', '1024 KB'],
    [5_400_000, '5.1 MB', '5273.4 KB', '5.1 MB', '5273 KB', '5.1 MB'],
    [1_610_612_736, '1.5 GB', '1572864.0 KB', '1536.0 MB', '1572864 KB', '1.5 GB']
  ])('%s', (bytes, ...texts) => {
    expect([formatFileSize(bytes), sizeUpTo(bytes, 'KB'), sizeUpTo(bytes, 'MB'), wholeSize(bytes), shortSize(bytes)]).toEqual(texts)
  })

  it('megabytes without the unit', () => expect(megabytes(18_000_000)).toBe('17.2'))
})
