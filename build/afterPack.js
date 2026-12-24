const fs = require('fs')
const path = require('path')

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'linux') return

  const exeName = context.packager.executableName
  const exePath = path.join(context.appOutDir, exeName)
  const realExePath = path.join(context.appOutDir, `${exeName}.bin`)

  if (!fs.existsSync(exePath) || fs.existsSync(realExePath)) return

  fs.renameSync(exePath, realExePath)

  const wrapper = `#!/bin/sh
export ELECTRON_OZONE_PLATFORM_HINT=x11
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/${exeName}.bin" --ozone-platform=x11 --no-sandbox --disable-gpu-sandbox "$@"
`

  fs.writeFileSync(exePath, wrapper, { mode: 0o755 })
}
