import { bitcoinConfFile } from '../fileModels/bitcoin.conf'
import { sdk } from '../sdk'
import {
  getSelectedWallet,
  isPathSafeWalletName,
  rootDir,
  rpcArgs,
  walletLabel,
  walletActionVisibility,
} from '../utils'
import { i18n } from '../i18n'

export const restorewallet = sdk.Action.withoutInput(
  // id
  'restore-wallet',

  // metadata
  async ({ effects }) => {
    const conf = (await bitcoinConfFile.read().const(effects))!

    return {
      name: i18n('Restore wallet'),
      description: i18n('Restore wallet from the backup'),
      warning: i18n(
        'Recreates wallet ${wallet} from its backup file and loads it. Bitcoin refuses if that wallet still exists.',
        { wallet: walletLabel(await getSelectedWallet(effects)) },
      ),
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

    // Must mirror the naming used by the Backup Wallet action
    const backupFile = isPathSafeWalletName(wallet)
      ? `${rootDir}/${wallet}.dat`
      : `${rootDir}/default.dat`

    await sdk.SubContainer.withTemp(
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
      'Restore wallet',
      async (subc) => {
        return await subc.execFail(
          [
            'bitcoin-cli',
            ...rpcArgs({ prune: !!conf.prune }),
            'restorewallet',
            wallet,
            backupFile,
          ],
          { timeout: null },
        )
      },
    )

    return {
      version: '1',
      title: i18n('Success'),
      message: i18n('Wallet ${wallet} has been restored from ${file}', {
        wallet: walletLabel(wallet),
        file: backupFile,
      }),
      result: null,
    }
  },
)
