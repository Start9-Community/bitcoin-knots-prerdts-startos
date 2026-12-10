import { FileHelper, IMPOSSIBLE, T, VersionInfo } from '@start9labs/start-sdk'
import { rm } from 'fs/promises'
import { clearOnionTarget } from 'tor-startos/startos/utils/target'
import {
  bitcoinConfFile,
  decodeLegacyBitcoinConf,
  firstLegacyIncompatibleKey,
} from '../fileModels/bitcoin.conf'
import { sdk } from '../sdk'
import { peerHostId, peerPortInternal } from '../utils'

const bitcoinConfText = FileHelper.string(bitcoinConfFile.path)

const rewriteConf = async ({ effects }: Migration) => {
  await bitcoinConfText.update(effects, (text) =>
    text === null ? null : decodeLegacyBitcoinConf(text),
  )
}

/**
 * Reset all mempool settings to undefined so the new flavor's upstream
 * defaults take effect.
 */
/** Bitcoin Core's onion relay, which this flavor doesn't bind. */
const coreOnion = {
  packageId: 'bitcoind',
  hostId: peerHostId,
  internalPort: peerPortInternal,
}

const mempoolReset = {
  // Shared mempool settings
  persistmempool: undefined,
  maxmempool: undefined,
  mempoolexpiry: undefined,
  mempoolfullrbf: undefined,
  permitbaremultisig: undefined,
  datacarrier: undefined,
  datacarriersize: undefined,
  // Knots-specific mempool settings
  permitbaredatacarrier: undefined,
  rejectparasites: undefined,
  rejecttokens: undefined,
  mempoolreplacement: undefined,
  mempooltruc: undefined,
  permitbareanchor: undefined,
  permitephemeral: undefined,
  minrelaytxfee: undefined,
  bytespersigop: undefined,
  bytespersigopstrict: undefined,
  maxtxlegacysigops: undefined,
  limitancestorcount: undefined,
  limitancestorsize: undefined,
  limitdescendantcount: undefined,
  limitdescendantsize: undefined,
  permitbarepubkey: undefined,
  maxscriptsize: undefined,
  datacarriercost: undefined,
  acceptnonstddatacarrier: undefined,
  dustrelayfee: undefined,
  acceptunknownwitness: undefined,
  minrelaycoinblocks: undefined,
  minrelaymaturity: undefined,
}

type Migration = { effects: T.Effects }

const fromCore = {
  up: async ({ effects }: Migration) => {
    await bitcoinConfFile.merge(effects, mempoolReset)
    await clearOnionTarget(sdk, effects, coreOnion)
  },
  down: async ({ effects }: Migration) => {
    await bitcoinConfFile.merge(effects, mempoolReset)
  },
}

const fromCore30 = {
  ...fromCore,
  up: async (options: Migration) => {
    await fromCore.up(options)
    await rm('/media/startos/volumes/main/indexes/coinstatsindex', {
      recursive: true,
      force: true,
    }).catch(console.error)
  },
}

const fromCore31 = {
  ...fromCore,
  up: async (options: Migration) => {
    await fromCore30.up(options)
    await rm('/media/startos/volumes/main/fee_estimates.dat', {
      force: true,
    }).catch(console.error)
  },
}

const legacyCoreBridge = (migration: typeof fromCore) => ({
  up: async (options: Migration) => {
    await rewriteConf(options)
    await migration.up(options)
  },
  down: async (options: Migration) => {
    const text = await bitcoinConfText.read().once()
    const key = text === null ? undefined : firstLegacyIncompatibleKey(text)
    if (key !== undefined) {
      throw new Error(
        `This older Bitcoin Core release cannot preserve the ${key} setting. Change that setting or choose a newer Bitcoin Core release.`,
      )
    }
    await migration.down(options)
  },
})

export const current = VersionInfo.of({
  version: '#knotsprerdts:29.3:40',
  releaseNotes: {
    en_US:
      'Rebuilt with StartOS SDK 5.0, which requires StartOS 0.4.3 or newer. Stopping Bitcoin no longer waits on a health check that is still running, and its peer and ZMQ ports are forwarded over TCP only. An empty Connect list in Peer Settings turns off automatic outbound connections. Block Notify commands that contain `=` or `;` or start with `[` now run as entered, and Block Notify can no longer contain `#`. The built-in I2P router now uses i2pd 3.0. Wallet actions are disabled when the running node has its wallet turned off, including from an included config file. Pruning set in a file that bitcoin.conf includes is now detected, so services using Bitcoin can still fetch old blocks over RPC.',
    es_ES:
      'Reconstruido con el SDK 5.0 de StartOS, que requiere StartOS 0.4.3 o posterior. Detener Bitcoin ya no espera a una comprobación de estado en curso, y sus puertos de pares y ZMQ se reenvían solo por TCP. Una lista vacía en el modo Conectar de los ajustes de pares desactiva las conexiones salientes automáticas. Los comandos de Notificación de bloque que contienen `=` o `;` o empiezan por `[` ahora se ejecutan tal como se introducen, y Notificación de bloque ya no puede contener `#`. El enrutador I2P integrado ahora usa i2pd 3.0. Las acciones de monedero se desactivan cuando el nodo en ejecución tiene el monedero desactivado, incluso desde un archivo de configuración incluido. Ahora se detecta la poda configurada en un archivo que incluye bitcoin.conf, de modo que los servicios que usan Bitcoin pueden seguir obteniendo bloques antiguos por RPC.',
    de_DE:
      'Mit StartOS SDK 5.0 neu gebaut, das StartOS 0.4.3 oder neuer erfordert. Das Stoppen von Bitcoin wartet nicht mehr auf eine laufende Zustandsprüfung, und seine Peer- und ZMQ-Ports werden nur noch über TCP weitergeleitet. Eine leere Liste im Modus Verbinden deaktiviert automatische ausgehende Verbindungen. Blockbenachrichtigungs-Befehle, die `=` oder `;` enthalten oder mit `[` beginnen, werden jetzt genau wie eingegeben ausgeführt, und die Blockbenachrichtigung darf kein `#` mehr enthalten. Der integrierte I2P-Router verwendet jetzt i2pd 3.0. Wallet-Aktionen sind deaktiviert, wenn die Wallet im laufenden Knoten ausgeschaltet ist, auch über eine eingebundene Konfigurationsdatei. Pruning, das in einer von bitcoin.conf eingebundenen Datei eingestellt ist, wird jetzt erkannt, sodass Dienste, die Bitcoin nutzen, alte Blöcke weiterhin über RPC abrufen können.',
    pl_PL:
      'Przebudowano z użyciem StartOS SDK 5.0, który wymaga StartOS 0.4.3 lub nowszego. Zatrzymanie Bitcoina nie czeka już na trwającą kontrolę stanu, a jego porty peer i ZMQ są przekierowywane wyłącznie przez TCP. Pusta lista w trybie Połącz wyłącza automatyczne połączenia wychodzące. Polecenia Powiadomienia o bloku zawierające `=` lub `;` albo zaczynające się od `[` są teraz uruchamiane dokładnie tak, jak je wpisano, a Powiadomienie o bloku nie może już zawierać `#`. Wbudowany router I2P korzysta teraz z i2pd 3.0. Akcje portfela są wyłączone, gdy uruchomiony węzeł ma wyłączony portfel, także przez dołączony plik konfiguracyjny. Przycinanie ustawione w pliku dołączanym przez bitcoin.conf jest teraz wykrywane, dzięki czemu usługi korzystające z Bitcoina nadal mogą pobierać stare bloki przez RPC.',
    fr_FR:
      "Reconstruit avec le SDK 5.0 de StartOS, qui nécessite StartOS 0.4.3 ou une version ultérieure. L'arrêt de Bitcoin n'attend plus un contrôle d'état en cours, et ses ports pair et ZMQ ne sont plus redirigés qu'en TCP. Une liste vide en mode Connecter désactive les connexions sortantes automatiques. Les commandes de Notification de bloc qui contiennent `=` ou `;` ou commencent par `[` s’exécutent désormais telles que saisies, et la Notification de bloc ne peut plus contenir `#`. Le routeur I2P intégré utilise désormais i2pd 3.0. Les actions du portefeuille sont désactivées lorsque le nœud en cours d’exécution a son portefeuille désactivé, y compris par un fichier de configuration inclus. L’élagage défini dans un fichier inclus par bitcoin.conf est désormais détecté, de sorte que les services utilisant Bitcoin peuvent toujours récupérer d’anciens blocs via RPC.",
  },
  migrations: {
    up: rewriteConf,
    down: IMPOSSIBLE,
    other: {
      // Core ↔ #knotsprerdts, keyed by Core major series. Each line wrote bitcoin.conf with FileHelper.ini until the bound below.
      ['^28.4:38']: fromCore,
      ['^28 && <28.4:38']: legacyCoreBridge(fromCore),
      ['^29.4:25']: fromCore,
      ['^29 && <29.4:25']: legacyCoreBridge(fromCore),
      ['^30.3:25']: fromCore30,
      ['^30 && <30.3:25']: legacyCoreBridge(fromCore30),
      ['^31.1:27']: fromCore31,
      ['^31 && <31.1:27']: legacyCoreBridge(fromCore31),
      // Refused: Core 32 data on Knots 29.3 is a cross-major downgrade; the failed update rolls back to Core.
      ['^32']: {
        up: async () => {
          throw new Error(
            'Bitcoin Knots (pre-RDTS) cannot replace Bitcoin Core 32.x: it runs Knots 29.3, and moving a Core 32 data directory back to 29.3 is a downgrade across major versions. Keep Bitcoin Core, or uninstall it (which deletes the blockchain data) and install Bitcoin Knots (pre-RDTS) fresh.',
          )
        },
      },
      // #knots through :7 ran Knots 29.3.knots20260210 or earlier; :8 is the first RDTS build.
      ['<=#knots:29.3:7']: {
        up: rewriteConf,
      },
    },
  },
})
  .satisfies('29.4:15')
  .satisfies('28.4:28')
