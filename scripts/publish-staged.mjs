/**
 * Publica la versión de package.json en npm como *staged publish*: queda
 * preparada en npm y un mantenedor la aprueba en npmjs.com con su 2FA. Lo usa
 * `.github/workflows/release.yml` (vía `npm run release`) tras fusionar el PR
 * "chore: release".
 *
 * El Trusted Publisher del paquete solo permite staged publish: así, aunque
 * alguien se hiciera con el repo o con el CI, no podría publicar sin el 2FA
 * de un mantenedor.
 *
 * Pasos:
 * 1. Si esa versión ya está publicada en npm, no hace nada. El workflow corre
 *    con cada push a `main`, también sin release pendiente (`changeset publish`
 *    hacía esta misma comprobación).
 * 2. Construye y pasa las comprobaciones del paquete.
 * 3. `npm stage publish`, con procedencia (`NPM_CONFIG_PROVENANCE` en el workflow).
 * 4. `changeset tag`: crea la etiqueta `v<versión>` e imprime `New tag:`, que
 *    changesets/action lee para subir la etiqueta y crear la release de GitHub.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const { name, version } = JSON.parse(readFileSync('package.json', 'utf-8'))

/** En Windows `npm` y `npx` son `.cmd`, que solo arrancan con shell (para probarlo en local). */
const USE_SHELL = process.platform === 'win32'

/** Ejecuta un comando mostrando su salida, y falla si falla. */
function run(command, args) {
  execFileSync(command, args, { stdio: 'inherit', shell: USE_SHELL })
}

/**
 * Si `name@version` ya está publicada en npm (las preparadas sin aprobar no
 * cuentan). Solo un 404 significa «no publicada»: cualquier otro fallo (red,
 * registro caído) hace fallar el script en vez de intentar publicar a ciegas.
 */
function isPublished() {
  try {
    const output = execFileSync('npm', ['view', `${name}@${version}`, 'version'], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: USE_SHELL,
    })
    return output.trim() === version
  } catch (error) {
    if (String(error.stderr).includes('E404')) return false
    throw error
  }
}

if (isPublished()) {
  console.log(`${name}@${version} ya está publicada en npm: no hay nada que publicar.`)
  process.exit(0)
}

run('npm', ['run', 'build'])
run('npm', ['run', 'check:entries'])
run('npm', ['run', 'check:types'])
run('npm', ['stage', 'publish', '--access', 'public'])
console.log(
  `\n${name}@${version} preparada en npm. Apruébala en npmjs.com (o con \`npm stage approve\`) para publicarla.\n`,
)
run('npx', ['changeset', 'tag'])
