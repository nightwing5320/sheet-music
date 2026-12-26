// utils/createZip.ts
// 將多個檔案打包成 ZIP。圖片本身已壓縮過，因此只打包、不再壓縮，不需要額外套件

export interface ZipEntry {
  name: string
  data: Uint8Array<ArrayBuffer>
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})

const crc32 = (data: Uint8Array) => {
  let crc = 0xffffffff
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

export function createZip(entries: ZipEntry[], now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()

  const files: Uint8Array<ArrayBuffer>[] = []
  const directory: Uint8Array<ArrayBuffer>[] = []
  let offset = 0
  let directorySize = 0

  for (const { name, data } of entries) {
    const nameBytes = new TextEncoder().encode(name)

    // 檔案標頭與目錄共用的 26 bytes（0x0800：檔名為 UTF-8，中文才不會變亂碼）
    const common = new DataView(new ArrayBuffer(26))
    common.setUint16(0, 20, true)
    common.setUint16(2, 0x0800, true)
    common.setUint16(6, time, true)
    common.setUint16(8, date, true)
    common.setUint32(10, crc32(data), true)
    common.setUint32(14, data.length, true)
    common.setUint32(18, data.length, true)
    common.setUint16(22, nameBytes.length, true)
    const commonBytes = new Uint8Array(common.buffer)

    const local = new Uint8Array(30 + nameBytes.length)
    local.set([0x50, 0x4b, 0x03, 0x04])
    local.set(commonBytes, 4)
    local.set(nameBytes, 30)
    files.push(local, data)

    const central = new Uint8Array(46 + nameBytes.length)
    central.set([0x50, 0x4b, 0x01, 0x02, 20, 0])
    central.set(commonBytes, 6)
    new DataView(central.buffer).setUint32(42, offset, true)
    central.set(nameBytes, 46)
    directory.push(central)

    offset += local.length + data.length
    directorySize += central.length
  }

  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, entries.length, true)
  end.setUint16(10, entries.length, true)
  end.setUint32(12, directorySize, true)
  end.setUint32(16, offset, true)

  return new Blob([...files, ...directory, end.buffer], { type: 'application/zip' })
}
