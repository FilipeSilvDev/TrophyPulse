export type BinaryVdfValue = string | number | bigint | BinaryVdfObject
export interface BinaryVdfObject {
  [key: string]: BinaryVdfValue
}

const TYPE_MAP = 0x00
const TYPE_STRING = 0x01
const TYPE_INT32 = 0x02
const TYPE_FLOAT32 = 0x03
const TYPE_POINTER = 0x04
const TYPE_WIDESTRING = 0x05
const TYPE_COLOR = 0x06
const TYPE_UINT64 = 0x07
const TYPE_END = 0x08

export function parseBinaryVdf(buffer: Buffer): BinaryVdfObject {
  let offset = 0

  const readCString = (): string => {
    const start = offset
    while (offset < buffer.length && buffer[offset] !== 0x00) {
      offset++
    }
    const str = buffer.toString('utf8', start, offset)
    offset++ // pula o byte nulo 0x00
    return str
  }

  const readWideString = (): string => {
    const start = offset
    while (offset + 1 < buffer.length && (buffer[offset] !== 0x00 || buffer[offset + 1] !== 0x00)) {
      offset += 2
    }
    const str = buffer.toString('utf16le', start, offset)
    offset += 2
    return str
  }

  const readObject = (): BinaryVdfObject => {
    const obj: BinaryVdfObject = {}

    while (offset < buffer.length) {
      const type = buffer[offset++]
      if (type === TYPE_END || type === undefined) {
        break
      }

      const key = readCString()

      switch (type) {
        case TYPE_MAP:
          obj[key] = readObject()
          break
        case TYPE_STRING:
          obj[key] = readCString()
          break
        case TYPE_INT32:
        case TYPE_POINTER:
        case TYPE_COLOR:
          obj[key] = buffer.readInt32LE(offset)
          offset += 4
          break
        case TYPE_FLOAT32:
          obj[key] = buffer.readFloatLE(offset)
          offset += 4
          break
        case TYPE_WIDESTRING:
          obj[key] = readWideString()
          break
        case TYPE_UINT64:
          obj[key] = buffer.readBigUInt64LE(offset)
          offset += 8
          break
        default:
          // Tipo desconhecido: interrompe leitura deste bloco com segurança
          return obj
      }
    }

    return obj
  }

  return readObject()
}
