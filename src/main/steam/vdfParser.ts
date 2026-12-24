export type VdfObject = {
  [key: string]: string | VdfObject
}

export function parseVdf(text: string): VdfObject {
  const root: VdfObject = {}
  const stack: VdfObject[] = [root]

  // Remove comentários de linha (// ...) que às vezes aparecem em VDFs
  const lines = text.split(/\r?\n/)
  let pendingKey: string | null = null

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('//')) continue

    if (line === '{') {
      if (pendingKey !== null) {
        const obj: VdfObject = {}
        const current = stack[stack.length - 1]
        current[pendingKey] = obj
        stack.push(obj)
        pendingKey = null
      }
      continue
    }

    if (line === '}') {
      if (stack.length > 1) {
        stack.pop()
      }
      pendingKey = null
      continue
    }

    // Extrai strings entre aspas (respeitando escapes \")
    const matches = line.match(/"(?:\\.|[^"\\])*"/g)
    if (!matches || matches.length === 0) continue

    const unescape = (str: string): string =>
      str.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')

    if (matches.length >= 2) {
      const key = unescape(matches[0])
      const value = unescape(matches[1])
      stack[stack.length - 1][key] = value
      pendingKey = null
    } else if (matches.length === 1) {
      pendingKey = unescape(matches[0])
    }
  }

  return root
}
