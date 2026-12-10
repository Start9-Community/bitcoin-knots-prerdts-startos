import { bitcoinConfFile } from '../fileModels/bitcoin.conf'
import { sdk } from '../sdk'
import {
  ensureWalletLoaded,
  getSelectedWallet,
  rootDir,
  rpcArgs,
  walletActionVisibility,
} from '../utils'
import { i18n } from '../i18n'

export const getaddress = sdk.Action.withoutInput(
  // id
  'get-address',

  // metadata
  async ({ effects }) => {
    const conf = (await bitcoinConfFile.read().const(effects))!

    return {
      name: i18n('Get Address'),
      description: i18n('Get a new segwit address.'),
      warning: null,
      allowedStatuses: 'only-running',
      group: i18n('Wallet'),
      visibility: await walletActionVisibility(
        effects,
        conf?.raw?.disablewallet,
      ),
    }
  },

  // execution function
  async ({ effects }) => {
    const mountpoint = '/scripts'

    const conf = (await bitcoinConfFile.read().const(effects))!
    const wallet = await getSelectedWallet()

    const res = await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'bitcoind' },
      sdk.Mounts.of()
        .mountVolume({
          volume: sdk.volumes.main,
          subpath: null,
          mountpoint: rootDir,
          readonly: false,
        })
        .mountAssets({ subpath: null, mountpoint }),
      'getaddress',
      async (subc) => {
        await ensureWalletLoaded(subc, { prune: !!conf.prune, wallet })

        return await subc.execFail([
          'bitcoin-cli',
          ...rpcArgs({ prune: !!conf.prune, wallet }),
          'getnewaddress',
          '',
          'bech32',
        ])
      },
    )

    return {
      version: '1',
      title: i18n('Success'),
      message: i18n('Your new address is below.'),
      result: {
        type: 'single',
        value: String(res.stdout).trim(),
        copyable: true,
        qr: true,
        launchable: false,
        masked: false,
      },
    }
  },
)
